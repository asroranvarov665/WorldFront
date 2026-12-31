export interface VoiceSignalPayload {
  type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice';
  fromPlayerId: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class VoiceChatManager {
  private peers = new Map<string, RTCPeerConnection>();
  private audioEls = new Map<string, HTMLAudioElement>();
  private mutedPeers = new Set<string>();
  private localStream: MediaStream | null = null;
  private micEnabled = false;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private meterTimer: number | null = null;
  private lastSpeaking = false;
  private selfId = '';

  private sendSignal: (
    type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice',
    targetPlayerId: string,
    payload: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
  ) => void;
  private sendSpeaking: (speaking: boolean) => void;
  private onSpeakingChange: (playerId: string, speaking: boolean) => void;
  private onMicStateChange: (enabled: boolean, error?: string) => void;

  constructor(opts: {
    sendSignal: (
      type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice',
      targetPlayerId: string,
      payload: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
    ) => void;
    sendSpeaking: (speaking: boolean) => void;
    onSpeakingChange: (playerId: string, speaking: boolean) => void;
    onMicStateChange: (enabled: boolean, error?: string) => void;
  }) {
    this.sendSignal = opts.sendSignal;
    this.sendSpeaking = opts.sendSpeaking;
    this.onSpeakingChange = opts.onSpeakingChange;
    this.onMicStateChange = opts.onMicStateChange;
  }

  public isEnabled(): boolean {
    return this.micEnabled;
  }

  public isPeerMuted(playerId: string): boolean {
    return this.mutedPeers.has(playerId);
  }

  public togglePeerMute(playerId: string): boolean {
    const nextMuted = !this.mutedPeers.has(playerId);
    if (nextMuted) this.mutedPeers.add(playerId);
    else this.mutedPeers.delete(playerId);
    const el = this.audioEls.get(playerId);
    if (el) el.muted = nextMuted;
    return nextMuted;
  }

  public async toggleMic(selfId: string, peerIds: string[]): Promise<boolean> {
    this.selfId = selfId;
    if (this.micEnabled) {
      this.disableMic();
      return false;
    }
    return this.enableMic(selfId, peerIds);
  }

  public async enableMic(selfId: string, peerIds: string[]): Promise<boolean> {
    this.selfId = selfId;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onMicStateChange(false, 'Microphone unavailable');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.localStream = stream;
      this.micEnabled = true;
      this.startSpeakingMeter(stream);
      this.onMicStateChange(true);
      await this.syncPeers(selfId, peerIds, true);
      return true;
    } catch {
      this.micEnabled = false;
      this.onMicStateChange(false, 'Mic permission denied');
      return false;
    }
  }

  public disableMic() {
    this.micEnabled = false;
    this.stopSpeakingMeter();
    if (this.lastSpeaking) {
      this.lastSpeaking = false;
      this.sendSpeaking(false);
      if (this.selfId) this.onSpeakingChange(this.selfId, false);
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    for (const pc of this.peers.values()) {
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind === 'audio') {
          try {
            pc.removeTrack(sender);
          } catch {
            // ignore
          }
        }
      }
    }
    this.onMicStateChange(false);
  }

  public async syncPeers(selfId: string, peerIds: string[], forceOffer = false) {
    this.selfId = selfId;
    const activeSet = new Set(peerIds.filter((id) => id && id !== selfId));

    // Close removed peers
    for (const [id, pc] of this.peers.entries()) {
      if (!activeSet.has(id)) {
        pc.close();
        this.peers.delete(id);
        const el = this.audioEls.get(id);
        if (el) {
          el.srcObject = null;
          el.remove();
          this.audioEls.delete(id);
        }
        this.onSpeakingChange(id, false);
      }
    }

    // Create connections for active peers (always connect so player can hear others even if mic off)
    for (const peerId of activeSet) {
      let pc = this.peers.get(peerId);
      let isNew = false;
      if (!pc) {
        pc = this.createPeerConnection(peerId);
        this.peers.set(peerId, pc);
        isNew = true;
      }

      // Attach local mic tracks if mic is enabled and not already attached
      if (this.localStream) {
        const existingTracks = new Set(pc.getSenders().map((s) => s.track).filter(Boolean));
        let added = false;
        for (const track of this.localStream.getAudioTracks()) {
          if (!existingTracks.has(track)) {
            pc.addTrack(track, this.localStream);
            added = true;
          }
        }
        if (added && forceOffer) {
          await this.createAndSendOffer(peerId, pc);
          continue;
        }
      }

      // Deterministic offer initiator avoids glare
      if (isNew && selfId < peerId) {
        await this.createAndSendOffer(peerId, pc);
      }
    }
  }

  public async handleSignal(signal: VoiceSignalPayload) {
    const peerId = signal.fromPlayerId;
    if (!peerId || peerId === this.selfId) return;

    let pc = this.peers.get(peerId);
    if (!pc) {
      pc = this.createPeerConnection(peerId);
      this.peers.set(peerId, pc);
    }

    try {
      if (signal.type === 'rtc:offer' && signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        if (this.localStream) {
          const existingTracks = new Set(pc.getSenders().map((s) => s.track).filter(Boolean));
          for (const track of this.localStream.getAudioTracks()) {
            if (!existingTracks.has(track)) {
              pc.addTrack(track, this.localStream);
            }
          }
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendSignal('rtc:answer', peerId, { sdp: answer });
      } else if (signal.type === 'rtc:answer' && signal.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        }
      } else if (signal.type === 'rtc:ice' && signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch {
      // ignore transient WebRTC negotiation races
    }
  }

  private createPeerConnection(peerId: string): RTCPeerConnection {
    const pc = new RTCPeerConnection(RTC_CONFIG);

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        this.sendSignal('rtc:ice', peerId, { candidate: evt.candidate.toJSON() });
      }
    };

    pc.ontrack = (evt) => {
      const [stream] = evt.streams;
      if (!stream) return;
      let el = this.audioEls.get(peerId);
      if (!el) {
        el = document.createElement('audio');
        el.autoplay = true;
        el.setAttribute('playsinline', 'true');
        el.style.display = 'none';
        document.body.appendChild(el);
        this.audioEls.set(peerId, el);
      }
      el.srcObject = stream;
      el.muted = this.mutedPeers.has(peerId);
      el.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        pc.close();
        this.peers.delete(peerId);
      }
    };

    return pc;
  }

  private async createAndSendOffer(peerId: string, pc: RTCPeerConnection) {
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      this.sendSignal('rtc:offer', peerId, { sdp: offer });
    } catch {
      // ignore offer race
    }
  }

  private startSpeakingMeter(stream: MediaStream) {
    this.stopSpeakingMeter();
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      this.audioCtx = ctx;
      this.analyser = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.meterTimer = window.setInterval(() => {
        if (!this.analyser || !this.micEnabled) return;
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 255;
        const speaking = avg > 0.045;
        if (speaking !== this.lastSpeaking) {
          this.lastSpeaking = speaking;
          this.sendSpeaking(speaking);
          if (this.selfId) this.onSpeakingChange(this.selfId, speaking);
        }
      }, 180);
    } catch {
      // audio meter optional
    }
  }

  private stopSpeakingMeter() {
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    this.analyser = null;
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  public dispose() {
    this.disableMic();
    for (const pc of this.peers.values()) {
      pc.close();
    }
    this.peers.clear();
    for (const el of this.audioEls.values()) {
      el.srcObject = null;
      el.remove();
    }
    this.audioEls.clear();
    this.mutedPeers.clear();
  }
}

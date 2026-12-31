import { Difficulty, MapPresetId } from './types';

export interface RoomPlayerInfo {
  id: string;
  name: string;
  iso: string;
  color: string;
  avatarId?: string;
  avatarPhoto?: string;
  connected: boolean;
}

export interface RoomState {
  code: string;
  hostId: string;
  status: 'lobby' | 'playing';
  mapId: MapPresetId;
  difficulty: Difficulty;
  seed: number;
  players: RoomPlayerInfo[];
}

export type GameSyncAction =
  | { kind: 'attack'; targetIso: string; ratio: number; gx?: number; gy?: number }
  | { kind: 'build'; type: string; gx: number; gy: number }
  | { kind: 'ally'; targetIso: string }
  | { kind: 'aid'; targetIso: string; aidKind: 'troops' | 'gold'; amount: number }
  | { kind: 'joint_attack'; allyIso: string; targetIso: string }
  | { kind: 'shield' }
  | { kind: 'chat'; text: string };

export interface RoomActionEvent {
  seq: number;
  fromPlayerId: string;
  fromIso: string;
  fromName: string;
  action: GameSyncAction;
  serverTs: number;
}

export interface MultiplayerCallbacks {
  onStatus?: (connected: boolean) => void;
  onRoomState?: (room: RoomState | null, selfId: string) => void;
  onRoomStarted?: (room: RoomState, selfId: string) => void;
  onAction?: (event: RoomActionEvent) => void;
  onVoiceSignal?: (signal: {
    type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice';
    fromPlayerId: string;
    sdp?: RTCSessionDescriptionInit;
    candidate?: RTCIceCandidateInit;
  }) => void;
  onSpeaking?: (playerId: string, speaking: boolean) => void;
  onError?: (message: string) => void;
}

const TOKEN_STORAGE_PREFIX = 'worldball_room_token_';

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private cb: MultiplayerCallbacks;
  private selfId = '';
  private currentRoom: RoomState | null = null;
  private pendingQueue: string[] = [];
  private reconnectTimer: number | null = null;
  private shouldStayOpen = false;
  private lastJoinCode: string | null = null;

  constructor(cb: MultiplayerCallbacks) {
    this.cb = cb;
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  get id(): string {
    return this.selfId;
  }

  get room(): RoomState | null {
    return this.currentRoom;
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldStayOpen = true;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.cb.onStatus?.(true);
        // Rejoin room if disconnected mid-session
        if (this.lastJoinCode) {
          const token = this.getToken(this.lastJoinCode);
          if (token) {
            ws.send(
              JSON.stringify({
                type: 'room:join',
                code: this.lastJoinCode,
                token,
              })
            );
          }
        }
        while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const msg = this.pendingQueue.shift();
          if (msg) ws.send(msg);
        }
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(String(evt.data));
          this.handleMessage(data);
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.cb.onStatus?.(false);
        if (this.shouldStayOpen && this.currentRoom) {
          if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
          this.reconnectTimer = window.setTimeout(() => this.connect(), 1800);
        }
      };

      ws.onerror = () => {
        this.cb.onError?.('Connection error');
      };
    } catch {
      this.cb.onStatus?.(false);
    }
  }

  disconnect() {
    this.shouldStayOpen = false;
    this.lastJoinCode = null;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.currentRoom = null;
    this.selfId = '';
    this.cb.onRoomState?.(null, '');
  }

  private send(payload: Record<string, unknown>) {
    const encoded = JSON.stringify(payload);
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.pendingQueue.push(encoded);
      this.connect();
      return;
    }
    this.ws.send(encoded);
  }

  private handleMessage(data: Record<string, unknown>) {
    const type = data.type;
    if (type === 'room:state' || type === 'room:started') {
      const room = data.room as RoomState;
      const selfId = String(data.selfId || this.selfId);
      const selfToken = String(data.selfToken || '');
      this.selfId = selfId;
      this.currentRoom = room;
      this.lastJoinCode = room.code;
      if (selfToken) this.setToken(room.code, selfToken);
      if (type === 'room:started') {
        this.cb.onRoomStarted?.(room, selfId);
      } else {
        this.cb.onRoomState?.(room, selfId);
      }
      return;
    }
    if (type === 'room:action') {
      this.cb.onAction?.({
        seq: Number(data.seq) || 0,
        fromPlayerId: String(data.fromPlayerId || ''),
        fromIso: String(data.fromIso || ''),
        fromName: String(data.fromName || ''),
        action: data.action as GameSyncAction,
        serverTs: Number(data.serverTs) || Date.now(),
      });
      return;
    }
    if (type === 'rtc:speaking') {
      this.cb.onSpeaking?.(String(data.playerId || ''), Boolean(data.speaking));
      return;
    }
    if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
      this.cb.onVoiceSignal?.({
        type,
        fromPlayerId: String(data.fromPlayerId || ''),
        sdp: data.sdp as RTCSessionDescriptionInit | undefined,
        candidate: data.candidate as RTCIceCandidateInit | undefined,
      });
      return;
    }
    if (type === 'room:error') {
      this.cb.onError?.(String(data.message || 'Room error'));
    }
  }

  private getToken(code: string): string {
    try {
      return sessionStorage.getItem(`${TOKEN_STORAGE_PREFIX}${code}`) || '';
    } catch {
      return '';
    }
  }

  private setToken(code: string, token: string) {
    try {
      sessionStorage.setItem(`${TOKEN_STORAGE_PREFIX}${code}`, token);
    } catch {
      // ignore storage errors
    }
  }

  createRoom(opts: {
    name: string;
    iso: string;
    mapId: MapPresetId;
    difficulty: Difficulty;
    color: string;
    avatarId?: string;
    avatarPhoto?: string;
  }) {
    this.send({ type: 'room:create', ...opts });
  }

  joinRoom(opts: {
    code: string;
    name: string;
    iso: string;
    color: string;
    avatarId?: string;
    avatarPhoto?: string;
  }) {
    const code = opts.code.toUpperCase().trim();
    const token = this.getToken(code);
    this.send({ type: 'room:join', ...opts, code, token });
  }

  updateProfile(opts: {
    name?: string;
    iso?: string;
    color?: string;
    avatarId?: string;
    avatarPhoto?: string;
  }) {
    if (!this.currentRoom) return;
    this.send({ type: 'room:update_profile', ...opts });
  }

  setMap(mapId: MapPresetId, difficulty: Difficulty) {
    if (!this.currentRoom) return;
    this.send({ type: 'room:set_map', mapId, difficulty });
  }

  startMatch() {
    if (!this.currentRoom) return;
    this.send({ type: 'room:start' });
  }

  leaveRoom() {
    this.lastJoinCode = null;
    if (this.connected) {
      this.send({ type: 'room:leave' });
    }
    this.currentRoom = null;
    this.selfId = '';
    this.cb.onRoomState?.(null, '');
  }

  sendAction(action: GameSyncAction) {
    if (!this.currentRoom) return;
    this.send({ type: 'room:action', action });
  }

  sendVoiceSignal(
    type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice',
    targetPlayerId: string,
    payload: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
  ) {
    if (!this.currentRoom) return;
    this.send({ type, targetPlayerId, ...payload });
  }

  sendSpeaking(speaking: boolean) {
    if (!this.currentRoom) return;
    this.send({ type: 'rtc:speaking', speaking });
  }
}

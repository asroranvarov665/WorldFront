import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Pause, Play, Radio, Send, Square, Volume2 } from 'lucide-react';
import { GlobalChatMessage, GlobalVoicePeer } from '../game/multiplayer';
import { Lang } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';
import { PlayerAvatar } from './PlayerAvatar';

interface GlobalChatPanelProps {
  lang: Lang;
  selfGlobalId: string;
  messages: GlobalChatMessage[];
  voicePeers: GlobalVoicePeer[];
  liveVoiceJoined: boolean;
  liveMicEnabled: boolean;
  liveMicError?: string | null;
  connected: boolean;
  onSendText: (text: string) => void;
  onSendVoice: (audioDataUrl: string, durationSec: number) => void;
  onToggleLiveVoice: () => void;
  onToggleLiveMic: () => void;
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function GlobalChatPanel({
  lang,
  selfGlobalId,
  messages,
  voicePeers,
  liveVoiceJoined,
  liveMicEnabled,
  liveMicError,
  connected,
  onSendText,
  onSendVoice,
  onToggleLiveVoice,
  onToggleLiveMic,
}: GlobalChatPanelProps) {
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [recError, setRecError] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const recStartRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) t.stop();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const submitText = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onSendText(clean);
    setText('');
  };

  const stopRecording = () => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setRecError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecError(lang === 'uz' ? 'Mikrofon qo‘llab-quvvatlanmaydi' : 'Voice recording unavailable');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24000 })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recStartRef.current = Date.now();
      setRecSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        for (const t of stream.getTracks()) t.stop();
        streamRef.current = null;
        const durationSec = Math.min(12, Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000)));
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        if (blob.size < 400) return;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (dataUrl.length > 170_000) {
            setRecError(
              lang === 'uz'
                ? 'Ovozli xabar juda uzun — qisqaroq yozing (max 10s)'
                : 'Voice clip too large — keep it shorter'
            );
            return;
          }
          onSendVoice(dataUrl, durationSec);
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setRecording(true);
      recTimerRef.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - recStartRef.current) / 1000);
        setRecSec(s);
        if (s >= 10) stopRecording();
      }, 250);
    } catch {
      setRecError(lang === 'uz' ? 'Mikrofonga ruxsat berilmadi' : 'Microphone permission denied');
    }
  };

  const togglePlay = (msg: GlobalChatMessage) => {
    if (!msg.audioDataUrl) return;
    if (playingId === msg.id && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    // Strict allowlist check before playing remote audio data URL
    if (!/^data:audio\/(webm|ogg|mp4|mpeg|wav)(?:;codecs=[a-zA-Z0-9.,_-]+)?;base64,[A-Za-z0-9+/=]+$/.test(msg.audioDataUrl)) {
      return;
    }
    const audio = new Audio(msg.audioDataUrl);
    audioRef.current = audio;
    setPlayingId(msg.id);
    audio.onended = () => {
      setPlayingId(null);
      audioRef.current = null;
    };
    audio.onerror = () => {
      setPlayingId(null);
      audioRef.current = null;
    };
    void audio.play().catch(() => {
      setPlayingId(null);
      audioRef.current = null;
    });
  };

  return (
    <div className="space-y-2.5">
      {/* Live Global Voice Chat Strip */}
      <div className="p-2.5 rounded-xl bg-gradient-to-r from-[#132046]/95 to-[#1d174a]/95 border border-teal-400/30">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className={`w-4 h-4 shrink-0 ${liveVoiceJoined ? 'text-emerald-400 animate-pulse' : 'text-teal-300'}`} />
            <div className="min-w-0">
              <div className="text-xs font-black text-white truncate">
                {lang === 'uz' ? 'Global Voice Chat' : 'Global Voice Chat'}
                <span className="ml-1.5 font-mono text-[10px] text-teal-300">
                  ({voicePeers.length})
                </span>
              </div>
              <div className="text-[10px] text-slate-300 truncate">
                {connected
                  ? lang === 'uz'
                    ? 'Hamma o‘yinchilar bilan jonli gaplashish'
                    : 'Live voice room with online players'
                  : lang === 'uz'
                    ? 'Serverga ulanmoqda...'
                    : 'Connecting...'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {liveVoiceJoined && (
              <button
                type="button"
                onClick={onToggleLiveMic}
                className={`p-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  liveMicEnabled
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500/30 text-rose-200 border border-rose-400/40'
                }`}
                title={liveMicEnabled ? 'Mute' : 'Unmute'}
              >
                {liveMicEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleLiveVoice}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
                liveVoiceJoined
                  ? 'bg-rose-600/85 hover:bg-rose-500 text-white'
                  : 'bg-teal-500 hover:bg-teal-400 text-[#0c1a2e]'
              }`}
            >
              {liveVoiceJoined
                ? lang === 'uz'
                  ? 'Chiqish'
                  : 'Leave'
                : lang === 'uz'
                  ? 'Kirish'
                  : 'Join'}
            </button>
          </div>
        </div>

        {voicePeers.length > 0 && (
          <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-0.5">
            {voicePeers.map((vp) => (
              <div
                key={vp.peerId}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/35 border shrink-0 ${
                  vp.speaking ? 'border-emerald-400 ring-1 ring-emerald-400/50' : 'border-white/10'
                }`}
              >
                <PlayerAvatar
                  avatarId={vp.avatarId}
                  avatarPhoto={vp.avatarPhoto}
                  avatarFrame={vp.avatarFrame}
                  size={22}
                  speaking={vp.speaking}
                />
                <span className="text-[10px] font-bold text-white max-w-[70px] truncate">{vp.name}</span>
              </div>
            ))}
          </div>
        )}

        {liveMicError && <div className="mt-1.5 text-[10px] font-bold text-rose-300">{liveMicError}</div>}
      </div>

      {/* Chat Messages Stream with Profile Avatars */}
      <div
        ref={listRef}
        className="h-[225px] sm:h-[250px] overflow-y-auto space-y-2 p-2.5 rounded-xl bg-[#0e0c29]/90 border border-indigo-400/20"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 px-4">
            <Volume2 className="w-6 h-6 text-teal-400/60 mb-1.5" />
            {lang === 'uz'
              ? 'Global chat bo‘sh — birinchi bo‘lib yozing yoki ovozli xabar yuboring!'
              : 'Global chat is empty — say hi or send a voice message!'}
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === selfGlobalId;
            return (
              <div key={m.id} className={`flex items-start gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
                <div className="relative shrink-0 mt-0.5">
                  <PlayerAvatar
                    avatarId={m.avatarId}
                    avatarPhoto={m.avatarPhoto}
                    avatarFrame={m.avatarFrame}
                    size={34}
                  />
                  <div className="absolute -bottom-1 -right-1">
                    <FlagBallIcon iso={m.iso} size={14} />
                  </div>
                </div>
                <div
                  className={`max-w-[78%] px-2.5 py-1.5 rounded-xl border ${
                    mine
                      ? 'bg-teal-900/45 border-teal-400/35 text-white'
                      : 'bg-[#1a1642]/95 border-indigo-400/25 text-slate-100'
                  }`}
                >
                  <div className={`flex items-center gap-1.5 text-[10px] ${mine ? 'justify-end' : ''}`}>
                    {m.chatBadge && <span>{m.chatBadge}</span>}
                    <span className="font-black text-amber-200 truncate max-w-[110px]">{m.name}</span>
                    {m.title && (
                      <span className="px-1 py-0.2 rounded bg-teal-400/15 text-teal-300 font-bold text-[8.5px] truncate max-w-[85px]">
                        {m.title}
                      </span>
                    )}
                    <span className="font-mono text-[9px] text-slate-400">{formatClock(m.ts)}</span>
                  </div>

                  {m.kind === 'text' ? (
                    <div className="mt-0.5 text-xs leading-snug break-words">{m.text}</div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => togglePlay(m)}
                      className="mt-1 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/35 hover:bg-black/50 border border-teal-400/30 cursor-pointer"
                    >
                      {playingId === m.id ? (
                        <Pause className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                      ) : (
                        <Play className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                      )}
                      <div className="flex items-center gap-0.5 h-3.5">
                        {[5, 9, 13, 8, 12, 6, 10, 7, 11, 6].map((h, i) => (
                          <span
                            key={i}
                            className={`w-0.5 rounded-full ${
                              playingId === m.id ? 'bg-teal-300' : 'bg-slate-400'
                            }`}
                            style={{ height: `${h}px` }}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-[10px] text-teal-200 shrink-0">
                        {m.durationSec || 1}s
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {recError && <div className="text-[11px] font-bold text-rose-300 text-center">{recError}</div>}

      {/* Text Input + Voice Recorder Button */}
      <form onSubmit={submitText} className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={recording ? stopRecording : () => void startRecording()}
          className={`px-3 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
            recording
              ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
              : 'bg-teal-500/25 hover:bg-teal-500/40 text-teal-200 border border-teal-400/40'
          }`}
          title={lang === 'uz' ? 'Ovozli xabar yuborish (max 10s)' : 'Record voice message (max 10s)'}
        >
          {recording ? (
            <>
              <Square className="w-3.5 h-3.5 fill-white" />
              <span className="font-mono">{recSec}s</span>
            </>
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>

        <input
          type="text"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={recording}
          placeholder={
            recording
              ? lang === 'uz'
                ? 'Ovoz yozilmoqda... (to‘xtatish uchun ■ bosing)'
                : 'Recording... tap ■ to send'
              : lang === 'uz'
                ? 'Global chatga yozing...'
                : 'Message everyone...'
          }
          className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[#141136] border border-indigo-400/30 text-xs font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-400"
        />

        <button
          type="submit"
          disabled={recording || !text.trim()}
          className="p-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-[#1b1236] cursor-pointer shrink-0 transition-colors"
          aria-label="Send"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}

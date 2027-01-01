import { useState } from 'react';
import { Mic, MicOff, Users, X } from 'lucide-react';
import { RoomState } from '../game/multiplayer';
import { Lang, Nation } from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';

interface RoomVoiceBarProps {
  room: RoomState;
  selfId: string;
  nations: Nation[];
  lang: Lang;
  speakingIds: Set<string>;
  mutedPeerIds: Set<string>;
  micOn: boolean;
  micError: string | null;
  onToggleMic: () => void;
  onToggleMutePeer: (playerId: string) => void;
}

export function RoomVoiceBar({
  room,
  selfId,
  nations,
  lang,
  speakingIds,
  mutedPeerIds,
  micOn,
  micError,
  onToggleMic,
  onToggleMutePeer,
}: RoomVoiceBarProps) {
  const [expanded, setExpanded] = useState(false);
  const anyoneSpeaking = Array.from(speakingIds).some((id) => room.players.some((p) => p.id === id));

  return (
    <div className="fixed right-2.5 sm:right-3 bottom-[234px] sm:bottom-[128px] z-25 pointer-events-auto flex flex-col items-end gap-1.5">
      {/* Expanded Voice Chat Drawer (avatars + countries + per-player mute) */}
      {expanded && (
        <div className="hud-panel rounded-2xl p-2.5 w-[240px] max-w-[calc(100vw-24px)] shadow-2xl animate-pop-in space-y-2 border border-emerald-400/30">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
            <span className="text-[11px] font-black text-emerald-300 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" />
              {lang === 'uz' ? `Ovozli chat (${room.players.length})` : `Voice Chat (${room.players.length})`}
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="p-0.5 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
              aria-label="Close voice panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 max-h-[168px] overflow-y-auto">
            {room.players.map((pl) => {
              const nat = nations.find((n) => n.iso === pl.iso);
              const countryName = nat ? (lang === 'uz' ? nat.nameUz : nat.name) : pl.iso;
              const isSelf = pl.id === selfId;
              const isSpeaking = speakingIds.has(pl.id);
              const isMuted = isSelf ? !micOn : mutedPeerIds.has(pl.id);

              return (
                <button
                  key={pl.id}
                  type="button"
                  disabled={isSelf}
                  onClick={() => {
                    if (!isSelf) onToggleMutePeer(pl.id);
                  }}
                  className={`flex flex-col items-center p-1.5 rounded-xl border transition-colors ${
                    isSelf
                      ? 'bg-amber-400/10 border-amber-300/40 cursor-default'
                      : 'bg-[#1a1542]/90 border-indigo-400/20 hover:bg-[#2a2361] cursor-pointer'
                  } ${!pl.connected ? 'opacity-45' : ''}`}
                  title={`${pl.name} — ${countryName}`}
                >
                  <PlayerAvatar
                    avatarId={pl.avatarId}
                    avatarPhoto={pl.avatarPhoto}
                    avatarFrame={pl.avatarFrame}
                    size={32}
                    speaking={isSpeaking}
                    isHost={pl.id === room.hostId}
                    muted={isMuted}
                    label={pl.name}
                    sublabel={countryName}
                    className="w-full"
                  />
                </button>
              );
            })}
          </div>

          {micError && (
            <div className="text-[10px] font-bold text-rose-300 bg-rose-500/15 px-2 py-1 rounded-lg">
              {micError}
            </div>
          )}
        </div>
      )}

      {/* Always-reachable right-thumb Voice Mic pill + Expand toggle */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={`hud-panel h-9 px-2.5 rounded-xl flex items-center gap-1 text-[11px] font-extrabold cursor-pointer transition-colors ${
            anyoneSpeaking
              ? 'text-emerald-200 ring-2 ring-emerald-400'
              : expanded
                ? 'text-amber-200 ring-1 ring-amber-300/70'
                : 'text-sky-200 hover:bg-white/15'
          }`}
          title={lang === 'uz' ? "Ovozli chat ro'yxatini ochish" : 'Toggle voice roster'}
        >
          <Users className="w-3.5 h-3.5" />
          <span className="font-mono">{room.players.length}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMic}
          className={`h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs font-black cursor-pointer transition-all shadow-lg ${
            micOn
              ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-[0_0_14px_rgba(16,185,129,0.75)]'
              : 'hud-panel text-slate-200 hover:bg-white/15'
          }`}
          title={lang === 'uz' ? 'Mikrofonni yoqish / o‘chirish' : 'Toggle microphone'}
        >
          {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4 text-rose-300" />}
          <span>{micOn ? (lang === 'uz' ? 'GAP' : 'ON') : lang === 'uz' ? 'MIC' : 'OFF'}</span>
        </button>
      </div>
    </div>
  );
}

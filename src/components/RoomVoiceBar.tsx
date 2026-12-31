import { Mic, MicOff } from 'lucide-react';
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
  return (
    <div className="fixed top-14 left-3 z-20 pointer-events-auto flex flex-col gap-1 max-w-[calc(100vw-24px)]">
      <div className="hud-panel rounded-xl px-2 py-1.5 flex items-center gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={onToggleMic}
          className={`h-9 px-2.5 rounded-lg flex items-center gap-1 text-[10px] font-black transition-colors cursor-pointer shrink-0 ${
            micOn
              ? 'bg-emerald-500 text-white shadow-[0_0_10px_rgba(16,185,129,0.7)]'
              : 'bg-white/10 hover:bg-white/20 text-slate-200'
          }`}
          title={lang === 'uz' ? 'Mikrofon' : 'Microphone'}
        >
          {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5 text-rose-300" />}
          <span className="hidden sm:inline">{micOn ? 'ON' : 'OFF'}</span>
        </button>

        <div className="w-px h-7 bg-white/15 shrink-0" />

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
              className={`flex flex-col items-center w-[54px] shrink-0 transition-opacity ${
                isSelf ? 'cursor-default' : 'cursor-pointer hover:opacity-90'
              } ${!pl.connected ? 'opacity-45' : ''}`}
              title={`${pl.name} — ${countryName}`}
            >
              <PlayerAvatar
                avatarId={pl.avatarId}
                avatarPhoto={pl.avatarPhoto}
                size={32}
                speaking={isSpeaking}
                isHost={pl.id === room.hostId}
                muted={isMuted}
                sublabel={countryName}
              />
            </button>
          );
        })}
      </div>

      {micError && (
        <div className="hud-panel px-2.5 py-1 rounded-lg text-[10px] font-bold text-rose-300 w-fit">
          {micError}
        </div>
      )}
    </div>
  );
}

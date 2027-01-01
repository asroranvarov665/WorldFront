import { Crown, MicOff } from 'lucide-react';
import { getAvatarDef, getFrameDef, sanitizeAvatarPhoto } from '../game/avatars';

interface PlayerAvatarProps {
  avatarId?: string;
  avatarPhoto?: string;
  avatarFrame?: string;
  size?: number;
  speaking?: boolean;
  isHost?: boolean;
  muted?: boolean;
  label?: string;
  sublabel?: string;
  className?: string;
}

export function PlayerAvatar({
  avatarId,
  avatarPhoto,
  avatarFrame,
  size = 40,
  speaking = false,
  isHost = false,
  muted = false,
  label,
  sublabel,
  className = '',
}: PlayerAvatarProps) {
  const safePhoto = sanitizeAvatarPhoto(avatarPhoto);
  const def = getAvatarDef(avatarId);
  const frame = getFrameDef(avatarFrame);

  return (
    <div className={`flex flex-col items-center min-w-0 ${className}`}>
      <div
        className={`relative rounded-full flex items-center justify-center shrink-0 transition-all duration-150 ${
          speaking
            ? 'ring-[3px] ring-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)] scale-105'
            : `ring-[2.5px] ${frame.borderClass}`
        }`}
        style={{
          width: size,
          height: size,
          background: safePhoto ? '#0f172a' : `linear-gradient(135deg, ${def.bgFrom}, ${def.bgTo})`,
          boxShadow: speaking
            ? undefined
            : frame.glowColor
              ? `0 0 10px ${frame.glowColor}`
              : `0 0 0 1px ${def.ring}44`,
        }}
      >
        {safePhoto ? (
          <img
            src={safePhoto}
            alt={label || def.label.en}
            className="w-full h-full object-cover rounded-full"
            draggable={false}
          />
        ) : (
          <span
            className="leading-none select-none drop-shadow"
            style={{ fontSize: Math.max(12, Math.round(size * 0.54)) }}
          >
            {def.emoji}
          </span>
        )}

        {isHost && (
          <span className="absolute -top-1.5 -right-1 w-4 h-4 rounded-full bg-amber-400 text-[#1b1236] flex items-center justify-center shadow ring-1 ring-white/80">
            <Crown className="w-2.5 h-2.5 fill-current" />
          </span>
        )}

        {muted && (
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center shadow ring-1 ring-[#0f172a]">
            <MicOff className="w-2.5 h-2.5" />
          </span>
        )}
      </div>

      {label && (
        <div className="mt-1 text-[10px] font-extrabold text-white leading-tight truncate max-w-full text-center">
          {label}
        </div>
      )}
      {sublabel && (
        <div className="text-[9px] font-bold text-amber-200/90 leading-tight truncate max-w-full text-center">
          {sublabel}
        </div>
      )}
    </div>
  );
}

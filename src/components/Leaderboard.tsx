import { useState } from 'react';
import { ChevronDown, ChevronUp, Crown, Trophy } from 'lucide-react';
import { HudSnapshot, Lang, UI_TEXT, formatShort } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

interface LeaderboardProps {
  hud: HudSnapshot;
  lang: Lang;
  onSelectNation: (id: number) => void;
}

export function Leaderboard({ hud, lang, onSelectNation }: LeaderboardProps) {
  const [open, setOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 640 : false));
  const t = UI_TEXT[lang];
  const topFour = hud.topRows.filter((r) => r.rank <= 4);
  const leader = topFour[0];
  const pinnedPlayer = hud.topRows.find((r) => r.isPlayer && r.rank > 4);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed top-3 right-2.5 sm:right-3 z-20 hud-panel rounded-xl px-2 sm:px-2.5 py-1.5 flex items-center gap-1.5 hover:bg-white/10 transition-colors cursor-pointer pointer-events-auto"
        title={t.showBoard}
      >
        <Crown className="w-3.5 h-3.5 fill-amber-300 text-amber-300 shrink-0" />
        {leader && (
          <>
            <FlagBallIcon iso={leader.iso} size={17} />
            <span className="hidden sm:inline text-[11px] font-extrabold text-white max-w-[92px] truncate">
              {leader.label}
            </span>
            <span className="text-[10px] font-mono font-bold text-amber-200 tabular-nums">
              {leader.worldPct.toFixed(0)}%
            </span>
          </>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-slate-300 shrink-0" />
      </button>
    );
  }

  return (
    <div className="fixed top-[52px] sm:top-3 right-2.5 sm:right-3 z-30 w-[230px] sm:w-[255px] hud-panel rounded-xl overflow-hidden pointer-events-auto animate-pop-in">
      {/* Header with collapse toggle */}
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="w-full flex items-center justify-between px-3 py-1.5 bg-[#120e30]/80 border-b border-indigo-400/20 text-[11px] font-bold hover:bg-[#1a1545] transition-colors cursor-pointer"
        title={t.hideBoard}
      >
        <div className="flex items-center gap-1.5 text-amber-300 tabular-nums">
          <Trophy className="w-3.5 h-3.5 shrink-0" />
          <span>{hud.aliveCount} {t.alive}</span>
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <span>{t.land}</span>
          <span>{t.troops}</span>
          <ChevronUp className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        </div>
      </button>

      {/* Rows */}
      <div className="p-1.5 space-y-1">
        {topFour.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => onSelectNation(row.id)}
            className={`w-full flex items-center gap-2 px-2 py-1 rounded-lg text-left transition-colors cursor-pointer ${
              row.isPlayer
                ? 'bg-amber-400/20 ring-1 ring-amber-300/60'
                : 'hover:bg-white/10 bg-[#1a1542]/60'
            }`}
          >
            <span
              className={`w-5 text-center text-[11px] font-extrabold tabular-nums shrink-0 ${
                row.rank === 1
                  ? 'text-amber-300'
                  : row.rank === 2
                    ? 'text-slate-200'
                    : row.rank === 3
                      ? 'text-orange-300'
                      : 'text-slate-400'
              }`}
            >
              {row.rank === 1 ? <Crown className="w-3.5 h-3.5 mx-auto fill-amber-300 text-amber-300" /> : row.rank}
            </span>
            <FlagBallIcon iso={row.iso} size={18} />
            <span className="flex-1 min-w-0 truncate text-[12px] font-bold text-white">
              {row.label}
            </span>
            <span className="text-[11px] font-mono font-bold text-slate-300 tabular-nums shrink-0">
              {row.worldPct >= 10 ? `${Math.round(row.worldPct)}%` : `${row.worldPct.toFixed(1)}%`}
            </span>
            <span className="w-10 text-right text-[11px] font-mono font-extrabold text-sky-200 tabular-nums shrink-0">
              {formatShort(row.troops)}
            </span>
          </button>
        ))}

        {pinnedPlayer && (
          <>
            <div className="border-t border-indigo-400/20 my-1" />
            <button
              type="button"
              onClick={() => onSelectNation(pinnedPlayer.id)}
              className="w-full flex items-center gap-2 px-2 py-1 rounded-lg text-left bg-amber-400/20 ring-1 ring-amber-300/70 hover:bg-amber-400/30 transition-colors cursor-pointer"
            >
              <span className="w-5 text-center text-[11px] font-extrabold text-amber-300 tabular-nums shrink-0">
                {pinnedPlayer.rank}
              </span>
              <FlagBallIcon iso={pinnedPlayer.iso} size={18} />
              <span className="flex-1 min-w-0 truncate text-[12px] font-extrabold text-amber-100">
                {pinnedPlayer.label}
              </span>
              <span className="text-[11px] font-mono font-bold text-amber-200 tabular-nums shrink-0">
                {pinnedPlayer.worldPct.toFixed(1)}%
              </span>
              <span className="w-10 text-right text-[11px] font-mono font-extrabold text-amber-100 tabular-nums shrink-0">
                {formatShort(pinnedPlayer.troops)}
              </span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

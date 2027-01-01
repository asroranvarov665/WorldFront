import { useEffect, useState } from 'react';
import { Award, Medal, RefreshCw, Trophy, X } from 'lucide-react';
import { Lang } from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';

interface LeaderboardRow {
  rank: number;
  name: string;
  username?: string;
  avatarId: string;
  avatarFrame: string;
  level: number;
  wins: number;
  matches: number;
  bestWorldPct: number;
}

interface GlobalLeaderboardModalProps {
  lang: Lang;
  onClose: () => void;
}

export function GlobalLeaderboardModal({ lang, onClose }: GlobalLeaderboardModalProps) {
  const [entries, setEntries] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/telegram/leaderboard');
      if (!res.ok) throw new Error('Failed');
      const data = (await res.json()) as { entries?: LeaderboardRow[] };
      setEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      setError(lang === 'uz' ? "Reytingni yuklab bo'lmadi" : 'Could not load leaderboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/65 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-[460px] hud-panel rounded-2xl p-4 sm:p-5 animate-pop-in max-h-[88vh] flex flex-col relative">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-indigo-400/20">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-300" />
            <h2 className="text-lg font-black text-white">
              {lang === 'uz' ? 'Global Top-50 Reyting' : 'Global Top-50 Leaderboard'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load()}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-sky-200 cursor-pointer"
              title={lang === 'uz' ? 'Yangilash' : 'Refresh'}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="mt-3 overflow-y-auto flex-1 space-y-1.5 pr-0.5">
          {loading ? (
            <div className="py-10 text-center text-sm font-bold text-sky-200">
              {lang === 'uz' ? 'Yuklanmoqda...' : 'Loading...'}
            </div>
          ) : error ? (
            <div className="py-10 text-center text-sm font-bold text-rose-300">{error}</div>
          ) : entries.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <Medal className="w-8 h-8 text-amber-300/60 mx-auto" />
              <div className="text-sm font-bold text-slate-200">
                {lang === 'uz'
                  ? "Hozircha reyting bo'sh"
                  : 'No ranked matches yet'}
              </div>
              <div className="text-xs text-slate-400">
                {lang === 'uz'
                  ? "Telegram orqali o'ynab g'alaba qozoning va Top-50 ga kiring!"
                  : 'Play via Telegram to appear on the Top-50 board!'}
              </div>
            </div>
          ) : (
            entries.map((row) => {
              const medalColor =
                row.rank === 1
                  ? 'text-amber-300'
                  : row.rank === 2
                    ? 'text-slate-200'
                    : row.rank === 3
                      ? 'text-amber-500'
                      : 'text-slate-400';

              return (
                <div
                  key={`${row.rank}-${row.name}-${row.username || ''}`}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl border ${
                    row.rank <= 3
                      ? 'bg-amber-400/10 border-amber-300/35'
                      : 'bg-[#141033]/85 border-indigo-400/20'
                  }`}
                >
                  <div className={`w-7 text-center font-mono font-black text-sm shrink-0 ${medalColor}`}>
                    {row.rank <= 3 ? ['🥇', '🥈', '🥉'][row.rank - 1] : `#${row.rank}`}
                  </div>
                  <PlayerAvatar
                    avatarId={row.avatarId}
                    avatarFrame={row.avatarFrame}
                    size={36}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-black text-white truncate">{row.name}</span>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-indigo-500/30 text-[9px] font-mono font-bold text-sky-200 shrink-0">
                        <Award className="w-2.5 h-2.5" />
                        Lv.{row.level}
                      </span>
                    </div>
                    {row.username && (
                      <div className="text-[10px] text-sky-300/80 truncate">@{row.username}</div>
                    )}
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className="text-xs font-black text-amber-300 tabular-nums">
                      {row.wins} {lang === 'uz' ? "g'al." : 'W'}
                    </div>
                    <div className="text-[10px] text-emerald-300 tabular-nums">
                      {row.bestWorldPct.toFixed(1)}%
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

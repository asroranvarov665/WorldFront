import { Eye, Flag, History, Play, RotateCcw, Send, Trophy, UserCheck } from 'lucide-react';
import { HudSnapshot, Lang, Nation, UI_TEXT, formatTime } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

interface EndModalProps {
  hud: HudSnapshot;
  lang: Lang;
  availableNations?: Nation[];
  onResume: () => void;
  onRestart: () => void;
  onChangeCountry: () => void;
  onOpenReplay?: () => void;
  onTakeOverNation?: (nationId: number) => void;
  onSpectate?: () => void;
  onShareResult?: () => void;
}

export function EndModal({
  hud,
  lang,
  availableNations = [],
  onResume,
  onRestart,
  onChangeCountry,
  onOpenReplay,
  onTakeOverNation,
  onSpectate,
  onShareResult,
}: EndModalProps) {
  const t = UI_TEXT[lang];
  if (hud.phase === 'playing' || hud.phase === 'title' || hud.phase === 'spectating') return null;

  const isPause = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';
  const isDefeat = hud.phase === 'defeat';
  const p = hud.player;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070b28]/65 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-[400px] hud-panel rounded-2xl p-5 sm:p-6 text-center animate-pop-in max-h-[92vh] overflow-y-auto">
        {p && (
          <div className="flex justify-center mb-3">
            <FlagBallIcon
              iso={p.iso}
              size={58}
              mood={isVictory ? 'king' : isPause ? 'neutral' : 'panic'}
              isKing={isVictory}
              isPlayer
            />
          </div>
        )}

        <h2
          className={`text-3xl font-black tracking-tight ${
            isVictory ? 'text-amber-300' : isPause ? 'text-white' : 'text-rose-400'
          }`}
        >
          {isPause ? t.paused : isVictory ? t.victoryTitle : t.defeatTitle}
        </h2>
        {!isPause && (
          <>
            <p className="text-sm text-sky-200 mt-1">
              {isVictory ? t.victoryDesc : t.defeatDesc}
            </p>
            {isVictory && hud.customMotto && (
              <p className="mt-1.5 text-xs italic font-bold text-amber-200">
                “{hud.customMotto}”
              </p>
            )}
          </>
        )}

        {p && (
          <div className="mt-4 grid grid-cols-2 gap-2 text-left">
            <div className="px-3 py-2 rounded-lg bg-[#141033]/85 border border-indigo-400/20">
              <div className="text-[10px] font-bold text-slate-400 uppercase">{t.finalRank}</div>
              <div className="text-lg font-black font-mono text-amber-300 tabular-nums flex items-center gap-1">
                <Trophy className="w-4 h-4" />#{p.rank}
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#141033]/85 border border-indigo-400/20">
              <div className="text-[10px] font-bold text-slate-400 uppercase">{t.peakLand}</div>
              <div className="text-lg font-black font-mono text-emerald-300 tabular-nums">
                {p.peakPct.toFixed(1)}%
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#141033]/85 border border-indigo-400/20">
              <div className="text-[10px] font-bold text-slate-400 uppercase">{t.conquered}</div>
              <div className="text-lg font-black font-mono text-white tabular-nums">
                {p.conquered}
              </div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#141033]/85 border border-indigo-400/20">
              <div className="text-[10px] font-bold text-slate-400 uppercase">{t.timePlayed}</div>
              <div className="text-lg font-black font-mono text-sky-300 tabular-nums">
                {formatTime(hud.gameTime)}
              </div>
            </div>
          </div>
        )}

        {/* #4 Match MVP & 💎 Feruza Reward Card */}
        {!isPause && hud.matchStats && (
          <div className="mt-3 p-3 rounded-xl bg-gradient-to-r from-teal-950/85 to-indigo-950/85 border border-teal-400/35 text-left">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-teal-300">
                  {lang === 'uz' ? 'MVP Unvon' : 'MVP Badge'}
                </div>
                <div className="text-sm font-black text-white">
                  🏆 {hud.matchStats.mvpLabel} · {hud.matchStats.unitsBuilt}{' '}
                  {lang === 'uz' ? 'texnika' : 'units'}
                </div>
              </div>
              {hud.matchStats.feruzaEarned > 0 && (
                <div className="px-2.5 py-1 rounded-xl bg-teal-400/20 border border-teal-300/50 text-center shrink-0">
                  <div className="text-[10px] font-bold text-teal-200">Feruza</div>
                  <div className="text-sm font-black font-mono text-teal-300">
                    +{hud.matchStats.feruzaEarned} 💎
                  </div>
                </div>
              )}
            </div>
            {hud.matchStats.feruzaBreakdown.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {hud.matchStats.feruzaBreakdown.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-1.5 py-0.5 rounded bg-black/30 text-[9px] font-bold text-teal-100"
                  >
                    {item}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* M6: On defeat, let player take over an unplayed alive AI nation OR spectate */}
        {isDefeat && (onTakeOverNation || onSpectate) && (
          <div className="mt-4 p-3 rounded-xl bg-[#131032]/90 border border-sky-400/30 text-left space-y-2">
            {availableNations.length > 0 && onTakeOverNation ? (
              <>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  {lang === 'uz'
                    ? "Boshqa davlatga o'tib davom eting"
                    : 'Take over an unplayed nation'}
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-[120px] overflow-y-auto pr-0.5">
                  {availableNations.slice(0, 10).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onTakeOverNation(n.id)}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#211c4e] hover:bg-sky-500/30 border border-indigo-400/25 text-left cursor-pointer transition-colors"
                    >
                      <FlagBallIcon iso={n.iso} size={20} />
                      <span className="text-[11px] font-bold text-white truncate">
                        {lang === 'uz' ? n.nameUz : n.name}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-[11px] font-bold text-slate-300">
                {lang === 'uz'
                  ? "Bo'sh davlat qolmadi — kuzatuvchi (Spectator) rejimiga o'tishingiz mumkin."
                  : 'No unplayed nations remain — switch to Spectator mode to watch live.'}
              </div>
            )}

            {onSpectate && (
              <button
                type="button"
                onClick={onSpectate}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-indigo-500/30 hover:bg-indigo-500/50 border border-indigo-300/40 text-xs font-extrabold text-indigo-100 cursor-pointer transition-colors"
              >
                <Eye className="w-4 h-4" />
                {lang === 'uz' ? 'Kuzatuvchi (Spectator) bo‘lish' : 'Enter Spectator Mode'}
              </button>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {isPause && (
            <button
              type="button"
              onClick={onResume}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#181236] font-black cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4 fill-[#181236]" />
              {t.resume}
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-black cursor-pointer transition-colors ${
              isPause
                ? 'bg-[#2a235e] hover:bg-[#3a3180] text-white'
                : 'bg-amber-400 hover:bg-amber-300 text-[#181236]'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            {isPause ? t.restart : t.playAgain}
          </button>
          {!isPause && onShareResult && (
            <button
              type="button"
              onClick={onShareResult}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-[#229ED9]/30 hover:bg-[#229ED9]/50 border border-[#229ED9]/50 text-sm font-extrabold text-sky-100 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4 text-sky-200" />
              {lang === 'uz' ? "Telegram'da natijani ulashish" : 'Share Result on Telegram'}
            </button>
          )}
          {onOpenReplay && hud.replayCount > 1 && (
            <button
              type="button"
              onClick={onOpenReplay}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/40 text-sm font-extrabold text-sky-200 cursor-pointer transition-colors"
            >
              <History className="w-4 h-4" />
              {t.replayBtn}
            </button>
          )}
          <button
            type="button"
            onClick={onChangeCountry}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-bold text-slate-200 cursor-pointer transition-colors"
          >
            <Flag className="w-4 h-4" />
            {t.changeCountry}
          </button>
        </div>
      </div>
    </div>
  );
}

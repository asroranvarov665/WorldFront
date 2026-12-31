import { Flag, History, Play, RotateCcw, Trophy } from 'lucide-react';
import { HudSnapshot, Lang, UI_TEXT, formatTime } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

interface EndModalProps {
  hud: HudSnapshot;
  lang: Lang;
  onResume: () => void;
  onRestart: () => void;
  onChangeCountry: () => void;
  onOpenReplay?: () => void;
}

export function EndModal({
  hud,
  lang,
  onResume,
  onRestart,
  onChangeCountry,
  onOpenReplay,
}: EndModalProps) {
  const t = UI_TEXT[lang];
  if (hud.phase === 'playing' || hud.phase === 'title') return null;

  const isPause = hud.phase === 'paused';
  const isVictory = hud.phase === 'victory';
  const p = hud.player;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070b28]/65 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-[390px] hud-panel rounded-2xl p-6 text-center animate-pop-in">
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

        <div className="mt-5 flex flex-col gap-2">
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

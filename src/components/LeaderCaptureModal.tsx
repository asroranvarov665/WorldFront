import { Coins, ShieldCheck, Skull } from 'lucide-react';
import { CapturedLeaderEvent, Lang, UI_TEXT, formatShort } from '../game/types';
import { FlagBallIcon } from './FlagBallIcon';

interface LeaderCaptureModalProps {
  event: CapturedLeaderEvent;
  lang: Lang;
  onResolve: (choice: 'defect' | 'execute') => void;
}

export function LeaderCaptureModal({ event, lang, onResolve }: LeaderCaptureModalProps) {
  const t = UI_TEXT[lang];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070916]/75 backdrop-blur-sm pointer-events-auto">
      <div className="w-full max-w-[400px] hud-panel rounded-2xl border-2 border-amber-400/70 p-5 text-center animate-pop-in shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300 mb-3">
          {t.leaderCaptured}
        </div>

        <div className="relative mx-auto w-28 h-28 rounded-2xl overflow-hidden border-2 border-amber-300/80 shadow-xl bg-[#151228]">
          <img
            src={event.portrait}
            alt={event.leaderName}
            className="w-full h-full object-cover"
          />
          <div className="absolute -bottom-1 -right-1">
            <FlagBallIcon iso={event.victimIso} size={32} mood="panic" />
          </div>
        </div>

        <h3 className="mt-3 text-xl font-black text-white">{event.leaderName}</h3>
        <div className="text-xs font-semibold text-sky-200">{event.leaderTitle}</div>
        <div className="mt-1 text-[11px] font-bold" style={{ color: event.color }}>
          {event.victimName}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onResolve('defect')}
            className="flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white font-black text-xs cursor-pointer transition-colors border border-emerald-300/50 shadow"
          >
            <ShieldCheck className="w-5 h-5" />
            <span className="leading-tight">{t.leaderDefect}</span>
            <span className="text-[10px] font-mono text-emerald-100">
              +{formatShort(event.recruitTroops)} {t.troops}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onResolve('execute')}
            className="flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white font-black text-xs cursor-pointer transition-colors border border-rose-300/50 shadow"
          >
            <Skull className="w-5 h-5" />
            <span className="leading-tight">{t.leaderExecute}</span>
            <span className="text-[10px] font-mono text-amber-200 flex items-center gap-0.5">
              <Coins className="w-3 h-3" />+{formatShort(event.executeGold)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

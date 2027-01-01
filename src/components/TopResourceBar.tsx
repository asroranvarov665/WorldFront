import { Coins, Factory, Users } from 'lucide-react';
import { formatPop } from '../game/production';
import { HudSnapshot, Lang, formatShort } from '../game/types';

interface TopResourceBarProps {
  hud: HudSnapshot;
  lang: Lang;
  onOpenFactory: () => void;
}

export function TopResourceBar({ hud, lang, onOpenFactory }: TopResourceBarProps) {
  const p = hud.player;
  const res = hud.resources;
  const stock = hud.stockpile;
  const queue = hud.factoryQueue || [];
  if (!p || !res || !stock) return null;

  const activeJob = queue[0];
  const pct = activeJob ? Math.min(100, Math.round((activeJob.progress / Math.max(0.1, activeJob.duration)) * 100)) : 0;
  const isMed = hud.mode === 'medieval';

  return (
    <div className="fixed top-[54px] lg:top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[calc(100vw-16px)]">
      <div className="hud-panel rounded-xl px-2 py-1 flex items-center gap-2 overflow-x-auto text-[11px] font-mono tabular-nums shadow-lg">
        {/* Population (Aholi soni) */}
        <div
          className="flex items-center gap-1 text-sky-200 shrink-0"
          title={lang === 'uz' ? 'Aholi soni (hudud va shaharlardan o‘sadi)' : 'Population (from land & cities)'}
        >
          <Users className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          <span className="font-black text-white">{formatPop(res.population)}</span>
        </div>

        <span className="w-px h-4 bg-white/15 shrink-0" />

        {/* Gold */}
        <div
          className="flex items-center gap-1 text-amber-200 shrink-0"
          title={lang === 'uz' ? 'Oltin (soliq, shahar, zavod, port, kon)' : 'Gold'}
        >
          <Coins className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="font-black text-amber-100">{formatShort(p.gold)}</span>
          <span className="text-[9px] text-emerald-300">+{formatShort(p.goldRate)}</span>
        </div>

        {/* Oil / Provisions */}
        <div
          className="flex items-center gap-0.5 text-sky-200 shrink-0"
          title={
            isMed
              ? lang === 'uz'
                ? 'Oziq-ovqat / Resurs (otliq, manjaniq, galiyon uchun)'
                : 'Supplies'
              : lang === 'uz'
                ? 'Neft (samolyot, desant, kema ishlab chiqarish uchun)'
                : 'Oil'
          }
        >
          <span>{isMed ? '🌾' : '🛢'}</span>
          <span className="font-black text-white">{res.oil}</span>
          <span className="text-[9px] text-emerald-300">+{res.oilRate}</span>
        </div>

        {/* Iron */}
        <div
          className="flex items-center gap-0.5 text-slate-200 shrink-0"
          title={lang === 'uz' ? 'Temir (qurol-yarog‘ ishlab chiqarish uchun)' : 'Iron'}
        >
          <span>⚙️</span>
          <span className="font-black text-white">{res.iron}</span>
          <span className="text-[9px] text-emerald-300">+{res.ironRate}</span>
        </div>

        <span className="w-px h-4 bg-white/15 shrink-0" />

        {/* Arsenal Counts — click to open Factory/Workshop Production panel */}
        <button
          type="button"
          onClick={onOpenFactory}
          className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          title={
            isMed
              ? lang === 'uz'
                ? 'Ustaxonada qo‘shin tayyorlash'
                : 'Open Workshop'
              : lang === 'uz'
                ? 'Zavodda texnika ishlab chiqarish'
                : 'Open Factory Production'
          }
        >
          <span className="flex items-center gap-0.5 text-lime-300 font-black">
            {isMed ? '🐎' : '🛡'}{stock.tank}
          </span>
          <span className="flex items-center gap-0.5 text-sky-300 font-black">
            {isMed ? '☄️' : '✈️'}{stock.jet}
          </span>
          {!isMed && (
            <span className="flex items-center gap-0.5 text-pink-300 font-black">
              🪂{stock.paratrooper}
            </span>
          )}
          <span className="flex items-center gap-0.5 text-purple-300 font-black">
            {isMed ? '⛵' : '🚢'}{stock.warship}
          </span>
          {!isMed && (
            <span className="flex items-center gap-0.5 text-cyan-300 font-black">
              🤿{stock.submarine}
            </span>
          )}
          <span className="ml-0.5 flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300/40 text-amber-200 text-[9px] font-sans font-black">
            <Factory className="w-3 h-3" />
            {activeJob
              ? `${pct}%`
              : isMed
                ? lang === 'uz'
                  ? 'Ustaxona'
                  : 'Workshop'
                : lang === 'uz'
                  ? 'Zavod'
                  : 'Build'}
          </span>
        </button>
      </div>
    </div>
  );
}

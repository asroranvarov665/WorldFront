import { useState } from 'react';
import type { CSSProperties, ComponentType } from 'react';
import {
  Anchor,
  Building2,
  Castle,
  Crosshair,
  EyeOff,
  Factory,
  Flame,
  GitCommitHorizontal,
  Orbit,
  Plane,
  PlaneTakeoff,
  Radar,
  Radiation,
  Shield,
  Ship,
  Swords,
  Truck,
  Waves,
} from 'lucide-react';
import { PRODUCED_UNIT_SET, ProducedUnitId } from '../game/production';
import { BUILDING_DEFS, BuildingType, HudSnapshot, Lang, UI_TEXT, formatShort } from '../game/types';

interface ActionDockProps {
  hud: HudSnapshot;
  lang: Lang;
  onSelectTool: (tool: BuildingType) => void;
  onOpenFactory?: () => void;
}

type DockTab = 'build' | 'army' | 'special';

const TAB_ITEMS: Record<DockTab, BuildingType[]> = {
  build: ['city', 'factory', 'port', 'fort', 'sam'],
  army: ['tank', 'jet', 'warship', 'submarine', 'paratrooper'],
  special: ['bridge', 'spy', 'satellite', 'missile', 'nuke', 'shield'],
};

const MEDIEVAL_HIDDEN = new Set<BuildingType>(['submarine', 'paratrooper', 'satellite', 'missile', 'nuke']);

const MEDIEVAL_LABELS: Partial<Record<BuildingType, Record<Lang, string>>> = {
  city: { uz: "Qal'a shahar", en: 'Citadel' },
  factory: { uz: 'Bozor', en: 'Bazaar' },
  port: { uz: 'Bandargoh', en: 'Harbor' },
  fort: { uz: "Qo'rg'on", en: 'Keep' },
  sam: { uz: 'Minora', en: 'Tower' },
  tank: { uz: 'Otliq', en: 'Cavalry' },
  jet: { uz: 'Manjaniq', en: 'Catapult' },
  warship: { uz: 'Galiyon', en: 'Galleon' },
};

const SHORT_ROLE: Partial<Record<BuildingType, Record<Lang, string>>> = {
  city: { uz: '+Aholi/+35', en: '+Pop/+35' },
  factory: { uz: '+145/Zavod', en: '+145/Prod' },
  port: { uz: '+115/+Neft', en: '+115/+Oil' },
  fort: { uz: '+75%Himoya', en: '+75%Def' },
  sam: { uz: 'RaketaQarshi', en: 'AntiMissile' },
};

const ICONS: Record<BuildingType, ComponentType<{ className?: string; style?: CSSProperties }>> = {
  city: Building2,
  factory: Factory,
  port: Anchor,
  fort: Castle,
  sam: Radar,
  tank: Truck,
  jet: Plane,
  warship: Ship,
  submarine: Waves,
  paratrooper: PlaneTakeoff,
  spy: EyeOff,
  bridge: GitCommitHorizontal,
  satellite: Orbit,
  missile: Crosshair,
  nuke: Radiation,
  shield: Shield,
};

export function ActionDock({ hud, lang, onSelectTool, onOpenFactory }: ActionDockProps) {
  const [tab, setTab] = useState<DockTab>('build');
  const gold = hud.player?.gold ?? 0;
  const stock = hud.stockpile;
  const queueLen = hud.factoryQueue?.length ?? 0;
  const isMed = hud.mode === 'medieval';
  const t = UI_TEXT[lang];

  const ids = TAB_ITEMS[tab].filter((id) => !(isMed && MEDIEVAL_HIDDEN.has(id)));
  const visibleDefs = ids
    .map((id) => BUILDING_DEFS.find((d) => d.id === id))
    .filter((d): d is (typeof BUILDING_DEFS)[number] => Boolean(d));

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-[84px] sm:bottom-[82px] z-20 pointer-events-auto flex flex-col items-center gap-1 max-w-[calc(100vw-12px)]">
      {/* Compact 3-tab selector + Factory quick button */}
      <div className="hud-panel rounded-lg p-0.5 flex items-center gap-0.5">
        {(
          [
            { id: 'build', label: t.tabBuild },
            { id: 'army', label: t.tabArmy },
            { id: 'special', label: t.tabSpecial },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-2.5 py-0.5 rounded-md text-[10px] font-black transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-amber-400 text-[#1b1236] shadow-sm'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            {item.label}
          </button>
        ))}
        {onOpenFactory && (
          <button
            type="button"
            onClick={onOpenFactory}
            className="ml-0.5 px-2 py-0.5 rounded-md text-[10px] font-black bg-sky-500/25 hover:bg-sky-500/45 text-sky-100 border border-sky-400/35 flex items-center gap-1 cursor-pointer"
            title={
              isMed
                ? lang === 'uz'
                  ? 'Ustaxonada qo‘shin tayyorlash'
                  : 'Workshop Production'
                : lang === 'uz'
                  ? 'Zavodda texnika ishlab chiqarish'
                  : 'Factory Production'
            }
          >
            <Factory className="w-3 h-3 text-amber-300" />
            {isMed
              ? lang === 'uz'
                ? 'Ustaxona'
                : 'Workshop'
              : lang === 'uz'
                ? 'Zavod'
                : 'Factory'}
            {queueLen > 0 && (
              <span className="text-[9px] font-mono text-amber-300">({queueLen})</span>
            )}
          </button>
        )}
      </div>

      {/* Clean category tool buttons */}
      <div className="hud-panel rounded-xl px-1.5 py-1 flex items-center gap-1 max-w-full overflow-x-auto">
        {visibleDefs.map((def) => {
          const Icon =
            isMed && def.id === 'tank'
              ? Swords
              : isMed && def.id === 'jet'
                ? Flame
                : ICONS[def.id];
          const isManufactured = PRODUCED_UNIT_SET.has(def.id);
          const stockCount = isManufactured && stock ? stock[def.id as ProducedUnitId] ?? 0 : 0;
          const cost = hud.buildingCosts[def.id] ?? def.baseCost;
          const canUse = isManufactured ? stockCount > 0 : gold >= cost;
          const active = hud.activeTool === def.id;
          const displayLabel = isMed && MEDIEVAL_LABELS[def.id] ? MEDIEVAL_LABELS[def.id]![lang] : def.label[lang];
          const count =
            def.id === 'city' ||
            def.id === 'factory' ||
            def.id === 'port' ||
            def.id === 'fort' ||
            def.id === 'sam'
              ? hud.player?.buildings[def.id] ?? 0
              : 0;
          const shortRole = SHORT_ROLE[def.id]?.[lang];

          return (
            <button
              key={def.id}
              type="button"
              onClick={() => {
                if (isManufactured && stockCount <= 0 && onOpenFactory) {
                  onOpenFactory();
                  return;
                }
                onSelectTool(def.id);
              }}
              title={`${displayLabel} — ${def.desc[lang]} (${def.hotkey.toUpperCase()})`}
              className={`group relative flex flex-col items-center justify-center min-w-[56px] sm:min-w-[66px] px-1.5 py-1 rounded-lg transition-transform duration-150 cursor-pointer shrink-0 ${
                active
                  ? 'bg-indigo-500/45 ring-2 ring-amber-300 -translate-y-0.5'
                  : canUse
                    ? def.id === 'nuke'
                      ? 'bg-lime-950/80 hover:bg-lime-900/90 ring-1 ring-lime-400/40'
                      : 'bg-[#2a235e]/85 hover:bg-[#3a3180]/95'
                    : 'bg-[#191538]/75 opacity-65 hover:opacity-90'
              }`}
            >
              {count > 0 && (
                <span className="absolute top-0.5 right-1 text-[8px] font-mono font-bold text-amber-200 tabular-nums">
                  x{count}
                </span>
              )}
              <Icon className="w-4 h-4" style={{ color: def.accent }} />
              <span className="text-[9px] font-extrabold text-white/90 leading-tight mt-0.5 truncate max-w-[60px]">
                {displayLabel}
              </span>
              {isManufactured ? (
                <span
                  className={`text-[8px] font-mono font-black tabular-nums leading-none mt-0.5 ${
                    stockCount > 0 ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {stockCount > 0
                    ? `${lang === 'uz' ? 'Ombor' : 'Stock'}: ${stockCount}`
                    : lang === 'uz'
                      ? '+ Zavod'
                      : '+ Build'}
                </span>
              ) : (
                <>
                  <span
                    className={`text-[8px] font-mono font-black tabular-nums leading-none mt-0.5 ${
                      canUse ? 'text-amber-200' : 'text-rose-300'
                    }`}
                  >
                    {formatShort(cost)}
                  </span>
                  {shortRole && (
                    <span className="text-[7px] font-bold text-sky-200/85 leading-none mt-0.5">
                      {shortRole}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

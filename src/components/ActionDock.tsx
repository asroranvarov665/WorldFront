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
import { BUILDING_DEFS, BuildingType, HudSnapshot, Lang, UI_TEXT, formatShort } from '../game/types';

interface ActionDockProps {
  hud: HudSnapshot;
  lang: Lang;
  onSelectTool: (tool: BuildingType) => void;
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

export function ActionDock({ hud, lang, onSelectTool }: ActionDockProps) {
  const [tab, setTab] = useState<DockTab>('build');
  const gold = hud.player?.gold ?? 0;
  const isMed = hud.mode === 'medieval';
  const t = UI_TEXT[lang];

  const ids = TAB_ITEMS[tab].filter((id) => !(isMed && MEDIEVAL_HIDDEN.has(id)));
  const visibleDefs = ids
    .map((id) => BUILDING_DEFS.find((d) => d.id === id))
    .filter((d): d is (typeof BUILDING_DEFS)[number] => Boolean(d));

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-[84px] sm:bottom-[82px] z-20 pointer-events-auto flex flex-col items-center gap-1 max-w-[calc(100vw-12px)]">
      {/* Compact 3-tab selector (A1: eliminates crowded scrolling bar) */}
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
          const cost = hud.buildingCosts[def.id] ?? def.baseCost;
          const canAfford = gold >= cost;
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

          return (
            <button
              key={def.id}
              type="button"
              onClick={() => onSelectTool(def.id)}
              title={`${displayLabel} (${def.hotkey.toUpperCase()})`}
              className={`group relative flex flex-col items-center justify-center min-w-[52px] sm:min-w-[60px] px-1.5 py-1 rounded-lg transition-transform duration-150 cursor-pointer shrink-0 ${
                active
                  ? 'bg-indigo-500/45 ring-2 ring-amber-300 -translate-y-0.5'
                  : canAfford
                    ? def.id === 'nuke'
                      ? 'bg-lime-950/80 hover:bg-lime-900/90 ring-1 ring-lime-400/40'
                      : 'bg-[#2a235e]/85 hover:bg-[#3a3180]/95'
                    : 'bg-[#191538]/75 opacity-55 hover:opacity-80'
              }`}
            >
              {count > 0 && (
                <span className="absolute top-0.5 right-1 text-[8px] font-mono font-bold text-amber-200 tabular-nums">
                  x{count}
                </span>
              )}
              <Icon className="w-4 h-4" style={{ color: def.accent }} />
              <span className="text-[9px] font-extrabold text-white/90 leading-tight mt-0.5 truncate max-w-[56px]">
                {displayLabel}
              </span>
              <span
                className={`text-[8px] font-mono font-black tabular-nums leading-none mt-0.5 ${
                  canAfford ? 'text-amber-200' : 'text-rose-300'
                }`}
              >
                {formatShort(cost)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

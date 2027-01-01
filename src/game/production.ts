import { Lang } from './types';

export type ProducedUnitId = 'tank' | 'jet' | 'warship' | 'submarine' | 'paratrooper';

export interface ProductionRecipe {
  id: ProducedUnitId;
  emoji: string;
  medievalEmoji?: string;
  label: Record<Lang, string>;
  medievalLabel?: Record<Lang, string>;
  role: Record<Lang, string>;
  medievalRole?: Record<Lang, string>;
  goldCost: number;
  oilCost: number;
  ironCost: number;
  baseSeconds: number;
  needsPort?: boolean;
  accent: string;
}

export const PRODUCTION_RECIPES: ProductionRecipe[] = [
  {
    id: 'tank',
    emoji: '🛡',
    medievalEmoji: '🐎',
    label: { uz: 'Tank', en: 'Tank' },
    medievalLabel: { uz: 'Otliq', en: 'Cavalry' },
    role: { uz: 'Frontda zirhli hujum', en: 'Armored frontline assault' },
    medievalRole: { uz: 'Tezkor otliq hujumi', en: 'Fast cavalry charge' },
    goldCost: 5000,
    oilCost: 12,
    ironCost: 22,
    baseSeconds: 12,
    accent: '#84cc16',
  },
  {
    id: 'jet',
    emoji: '✈️',
    medievalEmoji: '☄️',
    label: { uz: 'Samolyot', en: 'Jet' },
    medievalLabel: { uz: 'Manjaniq', en: 'Catapult' },
    role: { uz: 'Havodan zarba beradi', en: 'Fast air strike unit' },
    medievalRole: { uz: 'Qal’a devorlariga tosh otadi', en: 'Siege catapult volley' },
    goldCost: 8500,
    oilCost: 24,
    ironCost: 20,
    baseSeconds: 16,
    accent: '#60a5fa',
  },
  {
    id: 'paratrooper',
    emoji: '🪂',
    label: { uz: 'Desant', en: 'Paratrooper' },
    role: { uz: 'Dushman ortiga tushadi', en: 'Airborne behind-lines drop' },
    goldCost: 7500,
    oilCost: 18,
    ironCost: 10,
    baseSeconds: 14,
    accent: '#f472b6',
  },
  {
    id: 'warship',
    emoji: '🚢',
    medievalEmoji: '⛵',
    label: { uz: 'Kema', en: 'Warship' },
    medievalLabel: { uz: 'Galiyon', en: 'Galleon' },
    role: { uz: 'Dengiz hujumi (Port kerak)', en: 'Naval combat (Needs Port)' },
    medievalRole: { uz: 'Dengiz jang kemasi (Bandargoh kerak)', en: 'Naval galleon (Needs Harbor)' },
    goldCost: 10000,
    oilCost: 26,
    ironCost: 34,
    baseSeconds: 20,
    needsPort: true,
    accent: '#c084fc',
  },
  {
    id: 'submarine',
    emoji: '🤿',
    label: { uz: 'Suv osti', en: 'Submarine' },
    role: { uz: 'Yashirin dengiz zarbasi (Port kerak)', en: 'Stealth naval unit (Needs Port)' },
    goldCost: 12000,
    oilCost: 32,
    ironCost: 38,
    baseSeconds: 24,
    needsPort: true,
    accent: '#22d3ee',
  },
];

export const PRODUCED_UNIT_SET = new Set<string>(PRODUCTION_RECIPES.map((r) => r.id));

export function getProductionRecipe(id: ProducedUnitId): ProductionRecipe {
  return PRODUCTION_RECIPES.find((r) => r.id === id) || PRODUCTION_RECIPES[0];
}

export function getRecipeDisplay(r: ProductionRecipe, isMedieval: boolean, lang: Lang) {
  return {
    emoji: isMedieval && r.medievalEmoji ? r.medievalEmoji : r.emoji,
    label: isMedieval && r.medievalLabel ? r.medievalLabel[lang] : r.label[lang],
    role: isMedieval && r.medievalRole ? r.medievalRole[lang] : r.role[lang],
  };
}

export function calcProductionDuration(
  id: ProducedUnitId,
  factories: number,
  ports: number
): number {
  const recipe = getProductionRecipe(id);
  const speed = recipe.needsPort
    ? 1 + Math.max(0, ports) * 0.6 + Math.max(0, factories) * 0.25
    : 1 + Math.max(0, factories) * 0.55;
  return Math.max(3, Math.round((recipe.baseSeconds / speed) * 10) / 10);
}

export function formatPop(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(Math.round(n));
}

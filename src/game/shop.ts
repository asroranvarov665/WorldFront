import { Lang } from './types';

export type ShopCategory = 'frame' | 'title' | 'badge' | 'skin';

export interface ShopItem {
  id: string;
  category: ShopCategory;
  price: number; // in Feruza 💎
  label: Record<Lang, string>;
  desc: Record<Lang, string>;
  emoji: string;
  accent: string;
  /** Optional linked frame id or title text or badge glyph */
  value: string;
}

export const FERUZA_SHOP_ITEMS: ShopItem[] = [
  // Avatar Frames
  {
    id: 'frame_turquoise',
    category: 'frame',
    price: 80,
    label: { uz: 'Feruza ramka', en: 'Turquoise Frame' },
    desc: { uz: 'Avataringiz atrofida yorqin Feruza halqa', en: 'Glowing turquoise ring around avatar' },
    emoji: '💎',
    accent: '#2dd4bf',
    value: 'turquoise',
  },
  {
    id: 'frame_emerald',
    category: 'frame',
    price: 120,
    label: { uz: 'Zumrad ramka', en: 'Emerald Frame' },
    desc: { uz: 'Qimmatbaho yashil zumrad nur', en: 'Rich emerald glow frame' },
    emoji: '✳️',
    accent: '#34d399',
    value: 'emerald',
  },
  {
    id: 'frame_royal',
    category: 'frame',
    price: 200,
    label: { uz: 'Shohona oltin', en: 'Royal Crown' },
    desc: { uz: 'Imperatorlar uchun oltin-binafsha nur', en: 'Imperial gold-violet aura' },
    emoji: '👑',
    accent: '#fbbf24',
    value: 'royal',
  },
  {
    id: 'frame_blaze',
    category: 'frame',
    price: 260,
    label: { uz: 'Ajdaho olovi', en: 'Dragon Blaze' },
    desc: { uz: 'Yonib turuvchi qizil-olovli ramka', en: 'Blazing fiery frame' },
    emoji: '🔥',
    accent: '#fb923c',
    value: 'fire',
  },

  // Profile Titles (Unvonlar)
  {
    id: 'title_strateg',
    category: 'title',
    price: 60,
    label: { uz: 'Strateg', en: 'Strategist' },
    desc: { uz: 'Ismingiz ostida «Strateg» unvoni', en: 'Shows «Strategist» under your name' },
    emoji: '🧭',
    accent: '#38bdf8',
    value: 'Strateg',
  },
  {
    id: 'title_turon',
    category: 'title',
    price: 140,
    label: { uz: 'Turon Arsloni', en: 'Lion of Turan' },
    desc: { uz: 'Global chat va lobbi uchun unvon', en: 'Heroic title in chat & lobby' },
    emoji: '🦁',
    accent: '#f59e0b',
    value: 'Turon Arsloni',
  },
  {
    id: 'title_sarkarda',
    category: 'title',
    price: 180,
    label: { uz: 'Buyuk Sarkarda', en: 'Grand Warlord' },
    desc: { uz: 'Eng kuchli qo‘mondonlar unvoni', en: 'Title for elite commanders' },
    emoji: '⚔️',
    accent: '#ef4444',
    value: 'Buyuk Sarkarda',
  },
  {
    id: 'title_legend',
    category: 'title',
    price: 300,
    label: { uz: 'Jahon Afsonasi', en: 'World Legend' },
    desc: { uz: 'Noyob afsonaviy unvon', en: 'Legendary status title' },
    emoji: '🌟',
    accent: '#c084fc',
    value: 'Jahon Afsonasi',
  },

  // Global Chat Badges
  {
    id: 'badge_gem',
    category: 'badge',
    price: 50,
    label: { uz: 'Feruza belgi', en: 'Gem Badge' },
    desc: { uz: 'Chatda ismingiz yonida 💎 chiqadi', en: 'Displays 💎 beside your name in chat' },
    emoji: '💎',
    accent: '#2dd4bf',
    value: '💎',
  },
  {
    id: 'badge_bolt',
    category: 'badge',
    price: 75,
    label: { uz: 'Chaqmoq belgi', en: 'Lightning Badge' },
    desc: { uz: 'Chatda ismingiz yonida ⚡ chiqadi', en: 'Displays ⚡ beside your name in chat' },
    emoji: '⚡',
    accent: '#facc15',
    value: '⚡',
  },
  {
    id: 'badge_crown',
    category: 'badge',
    price: 150,
    label: { uz: 'Toj belgisi', en: 'Crown Badge' },
    desc: { uz: 'Chatda ismingiz yonida 👑 chiqadi', en: 'Displays 👑 beside your name in chat' },
    emoji: '👑',
    accent: '#fbbf24',
    value: '👑',
  },
  {
    id: 'badge_fire',
    category: 'badge',
    price: 120,
    label: { uz: 'Olov belgisi', en: 'Fire Badge' },
    desc: { uz: 'Chatda ismingiz yonida 🔥 chiqadi', en: 'Displays 🔥 beside your name in chat' },
    emoji: '🔥',
    accent: '#fb923c',
    value: '🔥',
  },

  // Map Ball Aura Skins
  {
    id: 'skin_feruza_aura',
    category: 'skin',
    price: 160,
    label: { uz: 'Feruza aura', en: 'Turquoise Aura' },
    desc: { uz: 'Xaritadagi davlat sharida moviy nur', en: 'Turquoise glow around your countryball' },
    emoji: '🌀',
    accent: '#2dd4bf',
    value: '#2dd4bf',
  },
  {
    id: 'skin_gold_aura',
    category: 'skin',
    price: 220,
    label: { uz: 'Oltin aura', en: 'Golden Aura' },
    desc: { uz: 'Xaritada oltin tojli porlash', en: 'Golden aura around your countryball' },
    emoji: '✨',
    accent: '#fbbf24',
    value: '#fbbf24',
  },
  {
    id: 'skin_crimson_aura',
    category: 'skin',
    price: 240,
    label: { uz: 'Alvon aura', en: 'Crimson Aura' },
    desc: { uz: 'Xaritada kuchli qizil energiya halqasi', en: 'Fierce crimson ring on the map' },
    emoji: '🔴',
    accent: '#f43f5e',
    value: '#f43f5e',
  },
];

export function getShopItem(id: string): ShopItem | undefined {
  return FERUZA_SHOP_ITEMS.find((i) => i.id === id);
}

/** Calculate Feruza reward earned from a match */
export function calcMatchFeruzaReward(opts: {
  victory: boolean;
  rank: number;
  conquered: number;
  worldPct: number;
  unitsBuilt: number;
  difficulty: 'easy' | 'normal' | 'hard' | 'chaos';
}): { total: number; breakdown: string[] } {
  const diffMult =
    opts.difficulty === 'chaos' ? 1.5 : opts.difficulty === 'hard' ? 1.3 : opts.difficulty === 'easy' ? 0.85 : 1;
  let base = opts.victory ? 120 : opts.rank <= 3 ? 45 : 18;
  const breakdown: string[] = [];
  breakdown.push(opts.victory ? `+${base} G‘alaba` : opts.rank <= 3 ? `+${base} Top 3` : `+${base} Ishtirok`);

  const conqBonus = Math.min(80, opts.conquered * 8);
  if (conqBonus > 0) {
    base += conqBonus;
    breakdown.push(`+${conqBonus} Fathlar`);
  }
  const territoryBonus = Math.min(60, Math.round(opts.worldPct * 0.7));
  if (territoryBonus > 0) {
    base += territoryBonus;
    breakdown.push(`+${territoryBonus} Hudud`);
  }
  const prodBonus = Math.min(40, opts.unitsBuilt * 4);
  if (prodBonus > 0) {
    base += prodBonus;
    breakdown.push(`+${prodBonus} Texnika`);
  }

  const total = Math.max(10, Math.round(base * diffMult));
  return { total, breakdown };
}

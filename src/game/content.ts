export type ScenarioId = 'modern' | '1400' | '1914' | 'grand_war';

export type GeneralId = 'emir' | 'sultan' | 'general' | 'president';

export type CosmeticId =
  | 'doppi'
  | 'crown'
  | 'sunglasses'
  | 'helmet'
  | 'halo'
  | 'aura_gold'
  | 'aura_fire'
  | 'aura_neon';

export const LEADER_PORTRAITS: Record<GeneralId, string> = {
  emir: '/src/assets/images/leader_emir_1798703211571.jpg',
  sultan: '/src/assets/images/leader_sultan_1798703212021.jpg',
  general: '/src/assets/images/leader_general_1798703211987.jpg',
  president: '/src/assets/images/leader_president_1798703211217.jpg',
};

export interface GeneralDef {
  id: GeneralId;
  portrait: string;
  cost: number;
  name: Record<'uz' | 'en', string>;
  buffDesc: Record<'uz' | 'en', string>;
  attackMult: number;
  defenseMult: number;
  growthMult: number;
  goldMult: number;
}

export const GENERALS: GeneralDef[] = [
  {
    id: 'emir',
    portrait: LEADER_PORTRAITS.emir,
    cost: 18000,
    name: { uz: 'Amir Temur (Sarkarda)', en: 'Emir Timur' },
    buffDesc: { uz: '+22% hujum · +10% tezlik', en: '+22% attack · +10% speed' },
    attackMult: 1.22,
    defenseMult: 1.05,
    growthMult: 1.1,
    goldMult: 1,
  },
  {
    id: 'sultan',
    portrait: LEADER_PORTRAITS.sultan,
    cost: 20000,
    name: { uz: 'Buyuk Sulton', en: 'Grand Sultan' },
    buffDesc: { uz: '+15% hujum · +20% oltin', en: '+15% attack · +20% gold' },
    attackMult: 1.15,
    defenseMult: 1.1,
    growthMult: 1.0,
    goldMult: 1.2,
  },
  {
    id: 'general',
    portrait: LEADER_PORTRAITS.general,
    cost: 17000,
    name: { uz: 'Temir General', en: 'Iron General' },
    buffDesc: { uz: '+28% himoya · +15% qo‘shin', en: '+28% defense · +15% growth' },
    attackMult: 1.08,
    defenseMult: 1.28,
    growthMult: 1.15,
    goldMult: 1,
  },
  {
    id: 'president',
    portrait: LEADER_PORTRAITS.president,
    cost: 16000,
    name: { uz: 'Prezident (Strateg)', en: 'Chief President' },
    buffDesc: { uz: '+30% oltin · +20% o‘sish', en: '+30% gold · +20% growth' },
    attackMult: 1.0,
    defenseMult: 1.05,
    growthMult: 1.2,
    goldMult: 1.3,
  },
];

export interface LeaderProfile {
  name: string;
  title: Record<'uz' | 'en', string>;
  archetype: GeneralId;
  portrait: string;
}

const SPECIFIC_LEADERS: Record<string, { name: string; archetype: GeneralId; titleUz: string; titleEn: string }> = {
  '860': { name: 'Amirzoda', archetype: 'emir', titleUz: 'O‘zbekiston Rahbari', titleEn: 'Leader of Uzbekistan' },
  '792': { name: 'Sulton Fotih', archetype: 'sultan', titleUz: 'Turkiya Sulton/Prezidenti', titleEn: 'Leader of Türkiye' },
  '398': { name: 'Xon Abulay', archetype: 'emir', titleUz: 'Qozog‘iston Hukmdori', titleEn: 'Leader of Kazakhstan' },
  '795': { name: 'Bosh Serdar', archetype: 'emir', titleUz: 'Turkmaniston Rahbari', titleEn: 'Leader of Turkmenistan' },
  '643': { name: 'Imperator', archetype: 'general', titleUz: 'Rossiya Rahbari', titleEn: 'Leader of Russia' },
  '840': { name: 'Prezident', archetype: 'president', titleUz: 'AQSH Prezidenti', titleEn: 'US President' },
  '156': { name: 'Sarkarda Li', archetype: 'general', titleUz: 'Xitoy Rahbari', titleEn: 'Leader of China' },
  '276': { name: 'Kansler', archetype: 'president', titleUz: 'Germaniya Rahbari', titleEn: 'Chancellor of Germany' },
  '826': { name: 'Bosh Vazir', archetype: 'president', titleUz: 'Britaniya Rahbari', titleEn: 'PM of Britain' },
  '364': { name: 'Shoh Ismoil', archetype: 'sultan', titleUz: 'Eron Rahbari', titleEn: 'Leader of Iran' },
  '818': { name: 'Misr Sultoni', archetype: 'sultan', titleUz: 'Misr Rahbari', titleEn: 'Leader of Egypt' },
};

export function getLeaderForNation(iso: string, fallbackName: string): LeaderProfile {
  const s = SPECIFIC_LEADERS[iso];
  if (s) {
    return {
      name: s.name,
      archetype: s.archetype,
      portrait: LEADER_PORTRAITS[s.archetype],
      title: { uz: s.titleUz, en: s.titleEn },
    };
  }
  const num = iso.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const archetypes: GeneralId[] = ['president', 'general', 'sultan', 'emir'];
  const arch = archetypes[num % archetypes.length];
  return {
    name: `${fallbackName.split(' ')[0]} ${arch === 'president' ? 'Prezidenti' : arch === 'general' ? 'Generali' : arch === 'sultan' ? 'Sultoni' : 'Amiri'}`,
    archetype: arch,
    portrait: LEADER_PORTRAITS[arch],
    title: { uz: `${fallbackName} rahbari`, en: `Leader of ${fallbackName}` },
  };
}

export interface CosmeticItem {
  id: CosmeticId;
  slot: 'hat' | 'aura';
  cost: number;
  emoji: string;
  label: Record<'uz' | 'en', string>;
}

export const COSMETIC_SHOP: CosmeticItem[] = [
  { id: 'doppi', slot: 'hat', cost: 0, emoji: '🎩', label: { uz: "Milliy do'ppi", en: 'Uzbek Doppi' } },
  { id: 'crown', slot: 'hat', cost: 8000, emoji: '👑', label: { uz: 'Oltin toj', en: 'Golden Crown' } },
  { id: 'helmet', slot: 'hat', cost: 6000, emoji: '🪖', label: { uz: 'Kaska', en: 'War Helmet' } },
  { id: 'sunglasses', slot: 'hat', cost: 5000, emoji: '😎', label: { uz: "Ko'zoynak", en: 'Shades' } },
  { id: 'halo', slot: 'hat', cost: 12000, emoji: '😇', label: { uz: 'Nurli halqa', en: 'Golden Halo' } },
  { id: 'aura_gold', slot: 'aura', cost: 10000, emoji: '✨', label: { uz: 'Oltin aura', en: 'Gold Aura' } },
  { id: 'aura_fire', slot: 'aura', cost: 14000, emoji: '🔥', label: { uz: 'Olovli aura', en: 'Flame Aura' } },
  { id: 'aura_neon', slot: 'aura', cost: 16000, emoji: '⚡', label: { uz: 'Neon aura', en: 'Neon Aura' } },
];

export interface ScenarioPreset {
  id: ScenarioId;
  label: Record<'uz' | 'en', string>;
  desc: Record<'uz' | 'en', string>;
  boostIsos: string[];
  recommendedMode: 'classic' | 'medieval';
  tint: string;
}

export const SCENARIOS: ScenarioPreset[] = [
  {
    id: 'modern',
    label: { uz: 'Zamonaviy', en: 'Modern' },
    desc: { uz: 'Bugungi kuchlar muvozanati', en: 'Balanced modern powers' },
    boostIsos: [],
    recommendedMode: 'classic',
    tint: '#38bdf8',
  },
  {
    id: '1400',
    label: { uz: '1400 Temuriylar', en: '1400 Timurid' },
    desc: { uz: "O'zbekiston, Turkiya & Eron kuchli", en: 'Rise of Timurids & Ottomans' },
    boostIsos: ['860', '792', '364', '818'],
    recommendedMode: 'medieval',
    tint: '#f59e0b',
  },
  {
    id: '1914',
    label: { uz: '1914 Jahon urushi', en: '1914 Great War' },
    desc: { uz: 'Yevropa va imperiyalar to‘qnashuvi', en: 'Clash of great empires' },
    boostIsos: ['276', '643', '826', '250', '792'],
    recommendedMode: 'medieval',
    tint: '#f87171',
  },
  {
    id: 'grand_war',
    label: { uz: 'Katta urush', en: 'Total War' },
    desc: { uz: 'Hamma 2x tez qo‘shin oladi!', en: 'Everyone grows 2x faster!' },
    boostIsos: ['860', '840', '643', '156', '398', '792'],
    recommendedMode: 'classic',
    tint: '#a78bfa',
  },
];

import { CustomFlagConfig, EmpireRiseEvent, Lang } from './types';

export const CAPITAL_NAMES: Record<string, string> = {
  '860': 'Toshkent',
  '398': 'Astana',
  '795': 'Ashxobod',
  '417': 'Bishkek',
  '762': 'Dushanbe',
  '792': 'Istanbul',
  '643': 'Moskva',
  '804': 'Kiyev',
  '642': 'Buxarest',
  '100': 'Sofiya',
  '818': 'Qohira',
  '276': 'Berlin',
  '250': 'Parij',
  '826': 'London',
  '380': 'Rim',
  '724': 'Madrid',
  '616': 'Varshava',
  '156': 'Pekin',
  '392': 'Tokio',
  '356': 'Dehli',
  '586': 'Islomobod',
  '364': 'Tehron',
  '004': 'Kobul',
  '682': 'Ar-Riyod',
  '840': 'Vashington',
  '076': 'Braziliya',
  '036': 'Kanberra',
  '410': 'Seul',
  '368': 'Bagdod',
  '300': 'Afina',
  '496': 'Ulan-Bator',
  '124': 'Ottava',
  '484': 'Mexiko',
  '032': 'Buenos-Ayres',
};

export function getCapitalName(iso: string, fallbackName: string): string {
  return CAPITAL_NAMES[iso] || fallbackName.slice(0, 10);
}

// Registry of custom player-created or rebel flags so flags.ts can render them anywhere
const customFlagRegistry = new Map<string, CustomFlagConfig>();

export function registerCustomFlag(iso: string, cfg: CustomFlagConfig) {
  customFlagRegistry.set(iso, cfg);
}

export function getCustomFlag(iso: string): CustomFlagConfig | undefined {
  return customFlagRegistry.get(iso);
}

export const DEFAULT_CUSTOM_FLAG: CustomFlagConfig = {
  name: 'Yangi Imperiya',
  primaryColor: '#1e3a8a',
  secondaryColor: '#facc15',
  accentColor: '#ef4444',
  pattern: 'crescent',
};

export const EMPIRE_PRESETS: Record<
  string,
  { uz: Omit<EmpireRiseEvent, 'iso'>; en: Omit<EmpireRiseEvent, 'iso'> }
> = {
  '860': {
    uz: {
      title: 'TEMURIYLAR IMPERIYASI',
      subtitle: "O'zbekiston yuksaldi!",
      motto: 'Kuch — adolatdadir!',
      buff1Title: 'Sipohiylar',
      buff1Desc: '+15% hujum kuchi',
      buff2Title: 'Ipak Yo‘li',
      buff2Desc: '-20% shahar & zavod narxi',
      color: '#38bdf8',
    },
    en: {
      title: 'TIMURID EMPIRE',
      subtitle: 'Uzbekistan has risen as',
      motto: 'Strength is in Justice!',
      buff1Title: 'Royal Cavalry',
      buff1Desc: '+15% attack power',
      buff2Title: 'Silk Road',
      buff2Desc: '-20% city & factory cost',
      color: '#38bdf8',
    },
  },
  '792': {
    uz: {
      title: 'USMONIYLAR IMPERIYASI',
      subtitle: 'Turkiya yuksaldi!',
      motto: 'Devlet-i Ebed-müddet',
      buff1Title: 'Yanicharlar',
      buff1Desc: '+15% hujum kuchi',
      buff2Title: 'Millet tizimi',
      buff2Desc: '-20% shahar narxi',
      color: '#ef4444',
    },
    en: {
      title: 'THE OTTOMAN EMPIRE',
      subtitle: 'Türkiye has risen as',
      motto: 'Devlet-i Ebed-müddet',
      buff1Title: 'Janissaries',
      buff1Desc: '+15% division attack',
      buff2Title: 'Millet System',
      buff2Desc: '-20% city build cost',
      color: '#ef4444',
    },
  },
  '398': {
    uz: {
      title: 'OLTIN O‘RDA XONLIGI',
      subtitle: "Qozog'iston yuksaldi!",
      motto: 'Cheksiz dasht hukmdori!',
      buff1Title: 'Otliq qo‘shin',
      buff1Desc: '+15% hujum kuchi',
      buff2Title: 'Dasht karvonlari',
      buff2Desc: '+25% oltin daromadi',
      color: '#22d3ee',
    },
    en: {
      title: 'GOLDEN HORDE',
      subtitle: 'Kazakhstan has risen as',
      motto: 'Lord of the Great Steppe',
      buff1Title: 'Steppe Riders',
      buff1Desc: '+15% attack power',
      buff2Title: 'Nomad Trade',
      buff2Desc: '+25% gold income',
      color: '#22d3ee',
    },
  },
  '643': {
    uz: {
      title: 'ROSSIYA IMPERIYASI',
      subtitle: 'Shimoliy qirollik yuksaldi!',
      motto: 'Buyuk Imperiya',
      buff1Title: 'Imperiya gvardiyasi',
      buff1Desc: '+15% hujum kuchi',
      buff2Title: 'Qishki mudofaa',
      buff2Desc: '+15% himoya kuchi',
      color: '#f59e0b',
    },
    en: {
      title: 'RUSSIAN EMPIRE',
      subtitle: 'Russia has risen as',
      motto: 'Northern Crown',
      buff1Title: 'Imperial Guard',
      buff1Desc: '+15% attack power',
      buff2Title: 'Winter Shield',
      buff2Desc: '+15% defense',
      color: '#f59e0b',
    },
  },
  '380': {
    uz: {
      title: 'RIM IMPERIYASI',
      subtitle: 'Italiya yuksaldi!',
      motto: 'SPQR — Abadiy shahar!',
      buff1Title: 'Legionlar',
      buff1Desc: '+15% hujum kuchi',
      buff2Title: 'Rim yo‘llari',
      buff2Desc: '+20% tezlik & oltin',
      color: '#f87171',
    },
    en: {
      title: 'ROMAN EMPIRE',
      subtitle: 'Italy has risen as',
      motto: 'SPQR — Eternal Glory',
      buff1Title: 'Legions',
      buff1Desc: '+15% attack power',
      buff2Title: 'Roman Roads',
      buff2Desc: '+20% growth & gold',
      color: '#f87171',
    },
  },
};

export function buildEmpireRiseEvent(
  iso: string,
  nationName: string,
  lang: Lang
): EmpireRiseEvent {
  const preset = EMPIRE_PRESETS[iso]?.[lang];
  if (preset) {
    return { ...preset, iso };
  }
  return lang === 'uz'
    ? {
        iso,
        title: `BUYUK ${nationName.toUpperCase()} IMPERIYASI`,
        subtitle: 'Yangi imperiya tug‘ildi!',
        motto: 'Tarix sahifasida abadiy!',
        buff1Title: 'Imperiya qo‘shini',
        buff1Desc: '+15% hujum kuchi',
        buff2Title: 'Xazina islohoti',
        buff2Desc: '-20% shahar & zavod narxi',
        color: '#facc15',
      }
    : {
        iso,
        title: `GRAND ${nationName.toUpperCase()} EMPIRE`,
        subtitle: 'A new empire rises!',
        motto: 'Forged in Conquest!',
        buff1Title: 'Imperial Army',
        buff1Desc: '+15% attack power',
        buff2Title: 'Treasury Reform',
        buff2Desc: '-20% city & factory cost',
        color: '#facc15',
      };
}

export const TECH_COSTS = [16000, 32000, 58000];

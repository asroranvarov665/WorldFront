export interface CountryMetaEntry {
  color: string;
  nameUz: string;
  stripes?: string[]; // fallback horizontal stripes for minor countries
  vertical?: boolean;
}

export const COUNTRY_META: Record<string, CountryMetaEntry> = {
  // Central Asia (featured prominently!)
  '860': { color: '#8f3d7f', nameUz: "O'zbekiston" },
  '398': { color: '#45b8b8', nameUz: "Qozog'iston" },
  '795': { color: '#58b368', nameUz: 'Turkmaniston' },
  '417': { color: '#d9534f', nameUz: "Qirg'iziston" },
  '762': { color: '#d64545', nameUz: 'Tojikiston' },
  '004': { color: '#3b7a4a', nameUz: "Afg'oniston" },

  // Major Powers
  '643': { color: '#4b68c4', nameUz: 'Rossiya' },
  '156': { color: '#c43b3b', nameUz: 'Xitoy' },
  '840': { color: '#3e62a8', nameUz: 'AQSH' },
  '124': { color: '#e05a4e', nameUz: 'Kanada' },
  '076': { color: '#2ea055', nameUz: 'Braziliya' },
  '356': { color: '#d98a2b', nameUz: 'Hindiston' },
  '036': { color: '#7852b0', nameUz: 'Avstraliya' },

  // Europe
  '804': { color: '#d4b43a', nameUz: 'Ukraina' },
  '616': { color: '#db5858', nameUz: 'Polsha' },
  '276': { color: '#b5923c', nameUz: 'Germaniya' },
  '250': { color: '#4673c2', nameUz: 'Fransiya' },
  '826': { color: '#b84256', nameUz: 'Buyuk Britaniya' },
  '380': { color: '#45a86b', nameUz: 'Italiya' },
  '724': { color: '#d97a38', nameUz: 'Ispaniya' },
  '620': { color: '#3b8c59', nameUz: 'Portugaliya' },
  '528': { color: '#e07a42', nameUz: 'Niderlandiya' },
  '056': { color: '#c49d3b', nameUz: 'Belgiya' },
  '752': { color: '#3e84b8', nameUz: 'Shvetsiya' },
  '578': { color: '#c74848', nameUz: 'Norvegiya' },
  '246': { color: '#5fa4c9', nameUz: 'Finlyandiya' },
  '208': { color: '#d44c4c', nameUz: 'Daniya' },
  '352': { color: '#6ba0d4', nameUz: 'Islandiya' },
  '372': { color: '#46b06b', nameUz: 'Irlandiya' },
  '112': { color: '#5fa15b', nameUz: 'Belarus' },
  '642': { color: '#c9a638', nameUz: 'Ruminiya' },
  '348': { color: '#589e5c', nameUz: 'Vengriya' },
  '203': { color: '#4c75c4', nameUz: 'Chexiya' },
  '703': { color: '#5c84c7', nameUz: 'Slovakiya' },
  '040': { color: '#d15c5c', nameUz: 'Avstriya' },
  '756': { color: '#d93d3d', nameUz: 'Shveytsariya' },
  '300': { color: '#4b98d9', nameUz: 'Gretsiya' },
  '100': { color: '#589e74', nameUz: 'Bolgariya' },
  '688': { color: '#8f5cb8', nameUz: 'Serbiya' },
  '191': { color: '#4e8bc4', nameUz: 'Xorvatiya' },
  '440': { color: '#c9a838', nameUz: 'Litva', stripes: ['#fdb913', '#006a44', '#c1272d'] },
  '428': { color: '#9e3e4b', nameUz: 'Latviya', stripes: ['#9e3039', '#ffffff', '#9e3039'] },
  '233': { color: '#488cc4', nameUz: 'Estoniya', stripes: ['#0072ce', '#111111', '#ffffff'] },

  // Middle East
  '792': { color: '#d9483b', nameUz: 'Turkiya' },
  '364': { color: '#8a82b8', nameUz: 'Eron' },
  '368': { color: '#b89448', nameUz: 'Iroq' },
  '682': { color: '#3b8c52', nameUz: 'Saudiya Arabistoni' },
  '760': { color: '#c9624f', nameUz: 'Suriya', stripes: ['#ce1126', '#ffffff', '#111111'] },
  '400': { color: '#b5885c', nameUz: 'Iordaniya', stripes: ['#111111', '#ffffff', '#007a3d'] },
  '887': { color: '#9c5a4a', nameUz: 'Yaman', stripes: ['#ce1126', '#ffffff', '#111111'] },
  '512': { color: '#c45b4e', nameUz: 'Ummon', stripes: ['#ffffff', '#db161b', '#008000'] },
  '784': { color: '#58a86a', nameUz: 'BAA', stripes: ['#00732f', '#ffffff', '#111111'] },
  '376': { color: '#4e88d4', nameUz: 'Isroil' },
  '268': { color: '#d94f58', nameUz: 'Gruziya', stripes: ['#ffffff', '#ff0000', '#ffffff'] },
  '051': { color: '#e08038', nameUz: 'Armaniston', stripes: ['#d90012', '#0033a0', '#f2a800'] },
  '031': { color: '#34adc4', nameUz: 'Ozarbayjon', stripes: ['#00b5e2', '#ef3340', '#509e2f'] },

  // South & East Asia
  '586': { color: '#3fa852', nameUz: 'Pokiston' },
  '050': { color: '#2b8a57', nameUz: 'Bangladesh', stripes: ['#006a4e', '#f42a41', '#006a4e'] },
  '524': { color: '#c94c5b', nameUz: 'Nepal', stripes: ['#dc143c', '#003893', '#dc143c'] },
  '496': { color: '#c46c38', nameUz: "Mo'g'uliston" },
  '392': { color: '#e0e4ec', nameUz: 'Yaponiya' },
  '410': { color: '#5280cf', nameUz: 'Janubiy Koreya' },
  '408': { color: '#c23a48', nameUz: 'Shimoliy Koreya', stripes: ['#024fa2', '#ed1c27', '#024fa2'] },
  '704': { color: '#cf4848', nameUz: 'Vyetnam' },
  '764': { color: '#7858b0', nameUz: 'Tailand' },
  '104': { color: '#a89c3b', nameUz: 'Myanma', stripes: ['#fecb00', '#34b233', '#ea2839'] },
  '458': { color: '#3d68b8', nameUz: 'Malayziya' },
  '360': { color: '#d95448', nameUz: 'Indoneziya' },
  '608': { color: '#4b7ec4', nameUz: 'Filippin' },
  '144': { color: '#b56e38', nameUz: 'Shri-Lanka', stripes: ['#8d153a', '#eb7400', '#00534e'] },
  '116': { color: '#4c75c4', nameUz: 'Kambodja', stripes: ['#032ea1', '#e00025', '#032ea1'] },
  '418': { color: '#c94c4c', nameUz: 'Laos', stripes: ['#ce1126', '#002868', '#ce1126'] },
  '158': { color: '#4888d4', nameUz: 'Tayvan' },
  '554': { color: '#3b8888', nameUz: 'Yangi Zelandiya' },
  '598': { color: '#b56038', nameUz: 'Papua Yangi Gvineya', stripes: ['#ce1126', '#111111', '#fcd116'] },

  // Americas
  '484': { color: '#469e5c', nameUz: 'Meksika' },
  '032': { color: '#5fa4d9', nameUz: 'Argentina' },
  '152': { color: '#cf4b4b', nameUz: 'Chili' },
  '170': { color: '#d9b438', nameUz: 'Kolumbiya' },
  '604': { color: '#cc5050', nameUz: 'Peru' },
  '862': { color: '#c99438', nameUz: 'Venesuela', stripes: ['#f7d117', '#003893', '#cf142b'] },
  '068': { color: '#6ba84f', nameUz: 'Boliviya', stripes: ['#d52b1e', '#f9e300', '#007934'] },
  '600': { color: '#489e78', nameUz: 'Paragvay', stripes: ['#d52b1e', '#ffffff', '#0038a8'] },
  '858': { color: '#5fa0d4', nameUz: 'Urugvay', stripes: ['#ffffff', '#0038a8', '#ffffff'] },
  '218': { color: '#d9b048', nameUz: 'Ekvador', stripes: ['#ffdd00', '#034ea2', '#ed1c24'] },
  '304': { color: '#b8c4d0', nameUz: 'Grenlandiya' },
  '192': { color: '#4c75c4', nameUz: 'Kuba', stripes: ['#002a8f', '#ffffff', '#cf142b'] },
  '320': { color: '#589ec4', nameUz: 'Gvatemala', stripes: ['#4997d0', '#ffffff', '#4997d0'], vertical: true },
  '340': { color: '#4a8ec9', nameUz: 'Gonduras', stripes: ['#0073cf', '#ffffff', '#0073cf'] },
  '558': { color: '#588ec9', nameUz: 'Nikaragua', stripes: ['#0067c6', '#ffffff', '#0067c6'] },
  '591': { color: '#b5545c', nameUz: 'Panama', stripes: ['#ffffff', '#072357', '#da121a'] },
  '188': { color: '#5072b8', nameUz: 'Kosta-Rika', stripes: ['#002b7f', '#ce1126', '#002b7f'] },
  '328': { color: '#4ba35c', nameUz: 'Gayana', stripes: ['#009e49', '#fcd116', '#ce1126'] },
  '740': { color: '#3b8c59', nameUz: 'Surinam', stripes: ['#377e3f', '#b40a2d', '#377e3f'] },

  // Africa
  '818': { color: '#cfa648', nameUz: 'Misr' },
  '434': { color: '#c48f3e', nameUz: 'Liviya' },
  '012': { color: '#58ab4b', nameUz: 'Jazoir' },
  '504': { color: '#c94c4c', nameUz: 'Marokash' },
  '788': { color: '#d45848', nameUz: 'Tunis' },
  '729': { color: '#9e6848', nameUz: 'Sudan', stripes: ['#d21034', '#ffffff', '#111111'] },
  '728': { color: '#4e8a64', nameUz: 'Janubiy Sudan', stripes: ['#111111', '#da121a', '#078930'] },
  '231': { color: '#5ca354', nameUz: 'Efiopiya', stripes: ['#078930', '#fcdd09', '#da121a'] },
  '566': { color: '#3d9957', nameUz: 'Nigeriya' },
  '710': { color: '#3e8c68', nameUz: 'JAR' },
  '404': { color: '#b5544c', nameUz: 'Keniya', stripes: ['#111111', '#bb0000', '#006600'] },
  '834': { color: '#4ba388', nameUz: 'Tanzaniya', stripes: ['#1eb53a', '#00a3dd', '#111111'] },
  '180': { color: '#4b78c4', nameUz: 'Kongo DR', stripes: ['#007fff', '#ce1021', '#007fff'] },
  '024': { color: '#c44848', nameUz: 'Angola', stripes: ['#cc092f', '#111111', '#cc092f'] },
  '508': { color: '#4b9e6c', nameUz: 'Mozambik', stripes: ['#007168', '#111111', '#fce100'] },
  '450': { color: '#54a36e', nameUz: 'Madagaskar', stripes: ['#ffffff', '#fc3d32', '#007e3a'] },
  '466': { color: '#b8a83b', nameUz: 'Mali', stripes: ['#14b53a', '#fcd116', '#ce1126'], vertical: true },
  '562': { color: '#d48238', nameUz: 'Niger', stripes: ['#e05206', '#ffffff', '#0db02b'] },
  '148': { color: '#4c75c4', nameUz: 'Chad', stripes: ['#002664', '#fecb00', '#c60c30'], vertical: true },
  '478': { color: '#489e64', nameUz: 'Mavritaniya', stripes: ['#cd2a3e', '#006233', '#cd2a3e'] },
  '686': { color: '#58a348', nameUz: 'Senegal', stripes: ['#00853f', '#fdef42', '#e31b23'], vertical: true },
  '288': { color: '#d4a638', nameUz: 'Gana', stripes: ['#ce1126', '#fcd116', '#006b3f'] },
  '120': { color: '#4b9e5c', nameUz: 'Kamerun', stripes: ['#007a5e', '#ce1126', '#fcd116'], vertical: true },
  '072': { color: '#5ca3cc', nameUz: 'Botsvana', stripes: ['#75aadb', '#111111', '#75aadb'] },
  '716': { color: '#589e48', nameUz: 'Zimbabve', stripes: ['#319208', '#ffd200', '#de2010'] },
  '516': { color: '#4e85c4', nameUz: 'Namibiya', stripes: ['#003580', '#d21034', '#009543'] },
  '894': { color: '#4b8f48', nameUz: 'Zambiya', stripes: ['#198a00', '#de2010', '#ef7d00'] },
  '706': { color: '#4b99d4', nameUz: 'Somali', stripes: ['#4189dd', '#ffffff', '#4189dd'] },
  '800': { color: '#b58a38', nameUz: 'Uganda', stripes: ['#111111', '#fcdc04', '#d90000'] },
  '384': { color: '#d98838', nameUz: "Kot-d'Ivuar", stripes: ['#f77f00', '#ffffff', '#009e60'], vertical: true },
  '324': { color: '#c48f3b', nameUz: 'Gvineya', stripes: ['#ce1126', '#fcd116', '#009460'], vertical: true },
  '854': { color: '#b84c4c', nameUz: 'Burkina-Faso', stripes: ['#ef2b2d', '#009e49', '#ef2b2d'] },
  '732': { color: '#c9a66b', nameUz: "G'arbiy Sahara", stripes: ['#111111', '#ffffff', '#007a3d'] },
  '266': { color: '#4b9e6e', nameUz: 'Gabon', stripes: ['#009e60', '#fcd116', '#3a75c4'] },
  '178': { color: '#48a354', nameUz: 'Kongo', stripes: ['#009543', '#fbde4a', '#dc241f'] },
  '140': { color: '#4c75c4', nameUz: 'MAR', stripes: ['#003082', '#ffffff', '#289728'] },
};

const FALLBACK_COLORS = [
  '#4ba36a', '#c96b4b', '#5280cc', '#c9a83c', '#8f5cb8',
  '#45b8a8', '#d45878', '#7ea845', '#6278c9', '#d48248',
];

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function darkenRgb(rgb: [number, number, number], factor = 0.58): [number, number, number] {
  return [
    Math.max(0, Math.round(rgb[0] * factor)),
    Math.max(0, Math.round(rgb[1] * factor)),
    Math.max(0, Math.round(rgb[2] * factor)),
  ];
}

export function hashCode(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getCountryMeta(iso: string, fallbackName: string): {
  color: string;
  rgb: [number, number, number];
  borderRgb: [number, number, number];
  nameUz: string;
} {
  const entry = COUNTRY_META[iso];
  const color = entry?.color ?? FALLBACK_COLORS[hashCode(iso + fallbackName) % FALLBACK_COLORS.length];
  const rgb = hexToRgb(color);
  return {
    color,
    rgb,
    borderRgb: darkenRgb(rgb, 0.52),
    nameUz: entry?.nameUz ?? fallbackName,
  };
}

export const QUICK_PICK_ISOS = [
  '860', // Uzbekistan
  '398', // Kazakhstan
  '792', // Turkey
  '643', // Russia
  '156', // China
  '840', // USA
  '124', // Canada
  '076', // Brazil
  '804', // Ukraine
  '616', // Poland
  '276', // Germany
  '356', // India
  '392', // Japan
  '818', // Egypt
  '036', // Australia
  '032', // Argentina
];

export type Lang = 'uz' | 'en';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type GameMode = 'classic' | 'medieval' | 'sandbox';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat' | 'spectating';

export type MapPresetId = 'world' | 'central_asia' | 'europe' | 'asia';

export type CustomFlagPattern = 'tricolor' | 'bicolor' | 'crescent' | 'cross' | 'star' | 'stripes';

export interface CustomFlagConfig {
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  pattern: CustomFlagPattern;
}

export interface TechState {
  attack: number; // 0..3 (+15% per tier)
  growth: number; // 0..3 (+20% per tier)
  weapons: number; // 0..3 (-15% missile/nuke cost per tier)
  defense: number; // 0..3 (+15% defense & SAM range per tier)
}

export interface TacticalArrow {
  id: number;
  label: string;
  points: Array<{ x: number; y: number }>;
  color: string;
  ownerId: number;
  active: boolean;
}

export interface EmpireRiseEvent {
  title: string;
  subtitle: string;
  iso: string;
  buff1Title: string;
  buff1Desc: string;
  buff2Title: string;
  buff2Desc: string;
  motto: string;
  color: string;
}

export interface ReplayFrame {
  t: number;
  w: number;
  h: number;
  data: Uint16Array;
  colors: Map<number, string>;
}

export interface CoalitionInfo {
  name: string;
  leaderId: number;
  members: Array<{ id: number; iso: string; name: string; color: string }>;
  bonusGoldRate: number;
}

export interface MapPreset {
  id: MapPresetId;
  lonMin: number;
  lonMax: number;
  latMin: number;
  latMax: number;
  defaultIso: string;
  label: Record<Lang, string>;
}

export const MAP_PRESETS: MapPreset[] = [
  {
    id: 'world',
    lonMin: -180,
    lonMax: 180,
    latMin: -57,
    latMax: 83,
    defaultIso: '860',
    label: { uz: 'Dunyo', en: 'World' },
  },
  {
    id: 'central_asia',
    lonMin: 40,
    lonMax: 96,
    latMin: 24,
    latMax: 58,
    defaultIso: '860',
    label: { uz: 'Markaziy Osiyo', en: 'Central Asia' },
  },
  {
    id: 'europe',
    lonMin: -14,
    lonMax: 52,
    latMin: 34,
    latMax: 71,
    defaultIso: '804',
    label: { uz: 'Yevropa', en: 'Europe' },
  },
  {
    id: 'asia',
    lonMin: 25,
    lonMax: 152,
    latMin: -12,
    latMax: 68,
    defaultIso: '860',
    label: { uz: 'Osiyo', en: 'Asia' },
  },
];

export type BuildingType =
  | 'city'
  | 'factory'
  | 'port'
  | 'fort'
  | 'sam'
  | 'tank'
  | 'jet'
  | 'warship'
  | 'submarine'
  | 'paratrooper'
  | 'spy'
  | 'bridge'
  | 'satellite'
  | 'missile'
  | 'nuke'
  | 'shield';

export interface BuildingDef {
  id: BuildingType;
  hotkey: string;
  baseCost: number;
  costStep: number;
  needsOwnTile: boolean;
  needsCoast: boolean;
  needsEnemyTile: boolean;
  needsWater: boolean;
  instant: boolean;
  accent: string;
  label: Record<Lang, string>;
  desc: Record<Lang, string>;
}

export const BUILDING_DEFS: BuildingDef[] = [
  {
    id: 'city',
    hotkey: '1',
    baseCost: 12000,
    costStep: 8000,
    needsOwnTile: true,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: false,
    instant: false,
    accent: '#fb923c',
    label: { uz: 'Shahar', en: 'City' },
    desc: { uz: '+650K aholi · +35 oltin/s · +18K limit', en: '+650K pop · +35 gold/s · +18K cap' },
  },
  {
    id: 'factory',
    hotkey: '2',
    baseCost: 10000,
    costStep: 6500,
    needsOwnTile: true,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: false,
    instant: false,
    accent: '#facc15',
    label: { uz: 'Zavod', en: 'Factory' },
    desc: { uz: '+145 oltin/s · +3 temir/s · texnika ishlab chiqaradi', en: '+145 gold/s · +3 iron/s · builds units' },
  },
  {
    id: 'port',
    hotkey: '3',
    baseCost: 14000,
    costStep: 9000,
    needsOwnTile: true,
    needsCoast: true,
    needsEnemyTile: false,
    needsWater: false,
    instant: false,
    accent: '#38bdf8',
    label: { uz: 'Port', en: 'Port' },
    desc: { uz: 'Sohil · +115 oltin/s · +2 neft/s · kemasozlik', en: 'Coast · +115 gold/s · +2 oil/s · shipyard' },
  },
  {
    id: 'fort',
    hotkey: '4',
    baseCost: 8500,
    costStep: 5000,
    needsOwnTile: true,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: false,
    instant: false,
    accent: '#f87171',
    label: { uz: "Qal'a", en: 'Fort' },
    desc: { uz: 'Chegarada dushmanga +75% himoya beradi', en: '+75% border defense against attacks' },
  },
  {
    id: 'sam',
    hotkey: '5',
    baseCost: 20000,
    costStep: 12000,
    needsOwnTile: true,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: false,
    instant: false,
    accent: '#a78bfa',
    label: { uz: 'SAM', en: 'SAM' },
    desc: { uz: 'Dushman raketalarini havoda urib tushiradi', en: 'Auto-intercepts enemy missiles' },
  },
  {
    id: 'tank',
    hotkey: '6',
    baseCost: 13500,
    costStep: 4500,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: true,
    needsWater: false,
    instant: false,
    accent: '#84cc16',
    label: { uz: 'Tank', en: 'Tank' },
    desc: { uz: 'Frontga zirhli hujum', en: 'Armored assault unit' },
  },
  {
    id: 'jet',
    hotkey: '7',
    baseCost: 19000,
    costStep: 6000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: true,
    needsWater: false,
    instant: false,
    accent: '#60a5fa',
    label: { uz: 'Samolyot', en: 'Jet' },
    desc: { uz: 'Gilam bombalash zarbasi', en: 'Carpet bombing airstrike' },
  },
  {
    id: 'warship',
    hotkey: '8',
    baseCost: 17000,
    costStep: 9000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: true,
    instant: false,
    accent: '#c084fc',
    label: { uz: 'Kema', en: 'Warship' },
    desc: { uz: 'Sohilni bombalaydi', en: 'Bombards enemy coasts' },
  },
  {
    id: 'submarine',
    hotkey: 's',
    baseCost: 21000,
    costStep: 10000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: true,
    instant: false,
    accent: '#22d3ee',
    label: { uz: 'Submarina', en: 'Submarine' },
    desc: { uz: 'Yashirin torpedo kemasi', en: 'Stealth torpedo hunter' },
  },
  {
    id: 'paratrooper',
    hotkey: 'p',
    baseCost: 16500,
    costStep: 7000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: true,
    needsWater: false,
    instant: false,
    accent: '#f472b6',
    label: { uz: 'Desant', en: 'Paratroop' },
    desc: { uz: "Dushman orqasiga askar tashlaydi", en: 'Drop troops behind lines' },
  },
  {
    id: 'spy',
    hotkey: 'x',
    baseCost: 15000,
    costStep: 6000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: true,
    needsWater: false,
    instant: false,
    accent: '#fbbf24',
    label: { uz: 'Josus', en: 'Spy' },
    desc: { uz: 'Bino portlatadi + oltin o‘g‘irlaydi', en: 'Sabotage buildings + steal gold' },
  },
  {
    id: 'bridge',
    hotkey: 'b',
    baseCost: 9500,
    costStep: 4000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: true,
    instant: false,
    accent: '#d6d3d1',
    label: { uz: "Ko'prik", en: 'Bridge' },
    desc: { uz: "Suv ustidan o'tish yo'li", en: 'Bridge across water' },
  },
  {
    id: 'satellite',
    hotkey: 'k',
    baseCost: 24000,
    costStep: 12000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: false,
    instant: true,
    accent: '#67e8f9',
    label: { uz: 'Sputnik', en: 'Satellite' },
    desc: { uz: '35s razvedka + hamma ko‘rinadi', en: '35s reveal all enemies & subs' },
  },
  {
    id: 'missile',
    hotkey: '9',
    baseCost: 26000,
    costStep: 12000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: true,
    needsWater: false,
    instant: false,
    accent: '#fb7185',
    label: { uz: 'Raketa', en: 'Missile' },
    desc: { uz: 'Aniq ballistik zarba', en: 'Ballistic precision strike' },
  },
  {
    id: 'nuke',
    hotkey: '0',
    baseCost: 52000,
    costStep: 25000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: true,
    needsWater: false,
    instant: false,
    accent: '#4ade80',
    label: { uz: 'Yadro', en: 'Nuke' },
    desc: { uz: 'Qo\'ziqorin bulut + radiatsiya', en: 'Mushroom cloud + fallout' },
  },
  {
    id: 'shield',
    hotkey: 'q',
    baseCost: 22000,
    costStep: 10000,
    needsOwnTile: false,
    needsCoast: false,
    needsEnemyTile: false,
    needsWater: false,
    instant: true,
    accent: '#22d3ee',
    label: { uz: 'Qalqon', en: 'Shield' },
    desc: { uz: '20s -50% zarar', en: '20s -50% incoming dmg' },
  },
];

export type CountryMood = 'neutral' | 'angry' | 'happy' | 'panic' | 'king';

export interface Nation {
  id: number;
  iso: string;
  name: string;
  nameUz: string;
  color: string;
  rgb: [number, number, number];
  borderRgb: [number, number, number];
  tiles: number;
  initialTiles: number;
  troops: number;
  maxTroops: number;
  troopRate: number;
  gold: number;
  goldRate: number;
  alive: boolean;
  isPlayer: boolean;
  centroidX: number;
  centroidY: number;
  sumX: number;
  sumY: number;
  cities: number;
  factories: number;
  ports: number;
  forts: number;
  sams: number;
  shieldTimer: number;
  mood: CountryMood;
  moodTimer: number;
  aggression: number;
  lastAiTick: number;
  atWarWith: Map<number, number>;
  allies: Map<number, number>;
  troopsOnFronts: number;
  conqueredCount: number;
  coastalCount: number;
  capitalX?: number;
  capitalY?: number;
  capitalName?: string;
  capitalAlive?: boolean;
  empireFormed?: boolean;
  isRebel?: boolean;
  customFlag?: CustomFlagConfig;
  coalitionName?: string;
  truceWith?: Map<number, number>;
  tradePactWith?: Map<number, number>;
  unrest?: number;
  vassalOf?: number;
}

export interface MarchingArmy {
  id: number;
  ownerId: number;
  label: string;
  points: Array<{ x: number; y: number }>;
  progress: number; // 0..1 along polyline
  x: number;
  y: number;
  angle: number;
  troops: number;
  color: string;
}

export interface ParatrooperDrop {
  id: number;
  ownerId: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number; // 0..1 flight
  dropped: boolean;
  chuteLife: number; // >0 after drop
}

export interface ResourceNode {
  id: number;
  kind: 'oil' | 'gold' | 'iron';
  gx: number;
  gy: number;
}

export interface TrainUnit {
  id: number;
  ownerId: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  t: number;
  dir: 1 | -1;
}

export interface BridgeLink {
  id: number;
  ownerId: number;
  gx: number;
  gy: number;
  horizontal: boolean;
}

export interface ShellTracer {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface CapturedLeaderEvent {
  victimId: number;
  victimIso: string;
  victimName: string;
  leaderName: string;
  leaderTitle: string;
  portrait: string;
  color: string;
  recruitTroops: number;
  executeGold: number;
}

export type SandboxBrushTool = 'land' | 'water' | 'city' | 'fort';

export interface BuildingInstance {
  id: number;
  type: 'city' | 'factory' | 'port' | 'fort' | 'sam';
  ownerId: number;
  gx: number;
  gy: number;
  level?: 1 | 2 | 3;
}

export interface Boat {
  id: number;
  ownerId: number;
  targetId: number;
  kind: 'transport' | 'warship' | 'submarine';
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  troops: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  stealthTimer?: number;
}

export interface TankUnit {
  id: number;
  ownerId: number;
  targetId: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  angle: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  life: number;
}

export interface FighterJet {
  id: number;
  ownerId: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  angle: number;
  progress: number;
  speed: number;
  bombsDropped: number;
}

export interface Missile {
  id: number;
  ownerId: number;
  kind: 'missile' | 'nuke';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  speed: number;
  intercepted: boolean;
  interceptProgress: number;
}

export interface RadiationZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface TradeConvoy {
  id: number;
  ownerId: number;
  partnerId: number;
  kind: 'cargo_ship' | 'caravan';
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  angle: number;
  goldValue: number;
  hp: number;
  maxHp: number;
}

export interface SpeechBubble {
  id: number;
  nationId: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'smoke' | 'spark' | 'confetti' | 'wake';
  rot?: number;
  vrot?: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  angle: number;
  life: number;
  maxLife: number;
  flagIso?: string;
}

export interface Explosion {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  kind: 'battle' | 'missile' | 'nuke' | 'skull' | 'intercept' | 'shield' | 'bomb';
  color: string;
}

export interface NewsItem {
  id: number;
  kind:
    | 'war'
    | 'takeover'
    | 'ally'
    | 'missile'
    | 'nuke'
    | 'airstrike'
    | 'joint'
    | 'trade'
    | 'capital'
    | 'rebel'
    | 'empire'
    | 'coalition'
    | 'spy'
    | 'para'
    | 'sat'
    | 'treaty'
    | 'leader';
  actorName: string;
  actorColor: string;
  targetName?: string;
  targetColor?: string;
  createdAt: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  mapId: MapPresetId;
  aliveCount: number;
  totalNations: number;
  gameTime: number;
  speed: 1 | 2;
  tradeCount: number;
  tech: TechState;
  planningMode: boolean;
  sandboxBrush: boolean;
  sandboxFounded: boolean;
  empireRise: EmpireRiseEvent | null;
  coalition: CoalitionInfo | null;
  replayCount: number;
  arrowsCount: number;
  scenario: 'modern' | '1400' | '1914' | 'grand_war';
  activeGeneral: 'emir' | 'sultan' | 'general' | 'president' | null;
  satelliteTimer: number;
  capturedLeader: CapturedLeaderEvent | null;
  ownedMines: { oil: number; gold: number; iron: number };
  resources?: {
    population: number;
    oil: number;
    oilRate: number;
    iron: number;
    ironRate: number;
  };
  stockpile?: Record<'tank' | 'jet' | 'warship' | 'submarine' | 'paratrooper', number>;
  activeUnits?: Record<'tank' | 'jet' | 'warship' | 'submarine' | 'paratrooper', number>;
  factoryQueue?: Array<{
    unit: 'tank' | 'jet' | 'warship' | 'submarine' | 'paratrooper';
    progress: number;
    duration: number;
  }>;
  factoryAutoFocus?: 'off' | 'tank' | 'jet' | 'warship' | 'submarine' | 'paratrooper';
  incomeBreakdown?: {
    base: number;
    tiles: number;
    cities: number;
    factories: number;
    ports: number;
    mines: number;
    diplomacy: number;
    total: number;
  };
  trainsCount: number;
  bridgesCount: number;
  sandboxTool: SandboxBrushTool;
  customMotto: string;
  musicEnabled?: boolean;
  nightMode?: boolean;
  autoGeneralOn: boolean;
  hasSave: boolean;
  blockadedPortsCount: number;
  hoverPreview: {
    name: string;
    troops: number;
    winPct: number;
    isAlly: boolean;
  } | null;
  equippedHat: string;
  equippedAura: string;
  unlockedCosmetics: string[];
  chokepoints?: Array<{
    id: string;
    name: Record<Lang, string>;
    gx: number;
    gy: number;
    ownerId: number;
    ownerIso: string;
    bonusGold: number;
  }>;
  matchStats?: {
    unitsBuilt: number;
    battlesWon: number;
    goldEarned: number;
    feruzaEarned: number;
    feruzaBreakdown: string[];
    mvpLabel: string;
  };
  player: {
    id: number;
    iso: string;
    name: string;
    nameUz: string;
    color: string;
    tiles: number;
    worldPct: number;
    troops: number;
    maxTroops: number;
    troopRate: number;
    gold: number;
    goldRate: number;
    rank: number;
    onFrontsPct: number;
    shieldTimer: number;
    conquered: number;
    peakPct: number;
    missilesFired: number;
    buildings: Record<'city' | 'factory' | 'port' | 'fort' | 'sam', number>;
    alive: boolean;
    empireFormed?: boolean;
    capitalName?: string;
  } | null;
  topRows: Array<{
    rank: number;
    id: number;
    iso: string;
    name: string;
    nameUz: string;
    label: string;
    worldPct: number;
    troops: number;
    color: string;
    isPlayer: boolean;
    isRemote?: boolean;
  }>;
  news: NewsItem[];
  selectedNation: {
    id: number;
    iso: string;
    name: string;
    nameUz: string;
    color: string;
    troops: number;
    worldPct: number;
    gold: number;
    rank: number;
    isAlly: boolean;
    allySeconds: number;
    isAtWar: boolean;
    canCallAllyAttack: boolean;
    allyWarTargetName: string;
    truceSeconds: number;
    tradePactSeconds: number;
    unrestPct: number;
    leaderName: string;
    leaderTitle: string;
    leaderPortrait: string;
    isVassal: boolean;
    vassalOfName: string;
  } | null;
  buildingCosts: Record<BuildingType, number>;
  activeTool: BuildingType | null;
  attackRatio: number;
  toast: { text: string; color: string; id: number } | null;
}

export const UI_TEXT = {
  uz: {
    gameTitle: 'Worldball Conquest',
    subtitle: 'Haqiqiy dunyo xaritasida davlatlar jangini boshqaring',
    pickCountry: 'Davlatni tanlang',
    pickMap: 'Xarita',
    searchCountry: 'Davlat qidirish...',
    playerName: 'Ismingiz',
    difficulty: 'Qiyinlik',
    easy: 'Oson',
    normal: "O'rtacha",
    hard: 'Qiyin',
    startGame: "O'yinni boshlash",
    alive: 'tirik',
    land: 'Yer',
    troops: "Qo'shin",
    gold: 'Oltin',
    attackSend: 'Hujum',
    onFronts: 'Front',
    ofWorld: 'dunyo',
    war: 'Urush',
    ally: 'Ittifoq',
    allied: 'Ittifoqchi',
    missile: 'Raketa',
    attack: 'Hujum',
    cancel: 'Bekor',
    paused: 'Pauza',
    resume: 'Davom etish',
    restart: 'Qayta boshlash',
    changeCountry: 'Xarita / Davlat',
    victoryTitle: "G'alaba!",
    defeatTitle: "Mag'lubiyat",
    victoryDesc: 'Siz dunyoni birlashtirdingiz!',
    defeatDesc: "Davlatingiz zabt etildi, qayta urinib ko'ring.",
    finalRank: "O'rin",
    peakLand: 'Eng katta hudud',
    conquered: 'Zabt etildi',
    timePlayed: 'Vaqt',
    missiles: 'Raketa',
    playAgain: "Qayta o'ynash",
    news: 'Yangilik',
    declaredWar: 'urush ochdi:',
    tookOver: 'egalladi:',
    alliedWith: 'ittifoq:',
    launchedMissile: 'raketa:',
    launchedNuke: 'YADRO:',
    launchedJet: 'aviazarba:',
    jointAttackNews: 'birga hujum:',
    tradeNews: 'karvon:',
    wins: "g'alaba",
    best: 'rekord',
    hintDesktop: "Qo'shniga bosing = hujum · Sudrang = xarita · G'ildirak = zoom",
    placeOnOwn: "O'z hududingizga bosing",
    placeOnCoast: 'Sohil chetiga bosing',
    placeOnWater: 'Dengizga bosing',
    placeOnEnemy: 'Dushman hududiga bosing',
    notEnoughGold: "Oltin yetarli emas!",
    shieldActive: 'Qalqon yoqildi (20s)!',
    allyBlock: 'Ittifoqchi! Avval urush oching.',
    menu: 'Menyu',
    fitMap: 'Butun xarita',
    focusMe: 'Mening davlatim',
    you: 'Siz',
    showBoard: 'Reyting',
    hideBoard: 'Yopish',
    showNews: 'Yangiliklar',
    sendTroops: "+Qo'shin",
    sendGold: '+5K',
    jointAttack: 'Birga hujum!',
    noWarTarget: 'Avval dushmanga hujum qiling!',
    aidSentTroops: "Qo'shin yuborildi!",
    aidSentGold: '+5K oltin yuborildi!',
    jointAttackSent: 'Ittifoqchi hujumga chiqdi!',
    needMoreTroops: "Qo'shin yetarli emas!",
    soloMode: 'Yakka',
    onlineMode: 'Onlayn',
    createRoom: 'Xona ochish',
    joinRoom: 'Kirish',
    roomCode: 'Xona kodi',
    copyLink: 'Havola nusxalash',
    linkCopied: 'Havola nusxalandi!',
    waitingHost: 'Xona egasi boshlashini kutmoqda...',
    playersInRoom: "Xonadagi o'yinchilar",
    leaveRoom: 'Chiqish',
    startMatch: 'Jangni boshlash',
    connecting: 'Ulanmoqda...',
    chatPlaceholder: 'Xabar...',
    hostBadge: 'Host',
    tradeLabel: 'Karvon',
    modeClassic: 'Hozirgi',
    modeMedieval: "O'rta asrlar",
    modeSandbox: "O'z davlating",
    techBtn: 'Texno',
    techTitle: 'Texnologiyalar daraxti',
    techAttack: 'Tank & Hujum',
    techGrowth: "Qo'shin o'sishi",
    techWeapons: 'Raketa narxi',
    techDefense: 'Himoya & SAM',
    planArrows: 'Reja',
    planStop: 'Ijro etish',
    planHint: "Xaritada hujum o'qlarini chizing (vaqt to'xtaydi!)",
    clearArrows: 'Tozalash',
    coalitionBtn: 'Koalitsiya',
    coalitionCreate: 'Blok tuzish',
    coalitionJoinHint: 'Avval ittifoqchi toping',
    coalitionAttack: 'Birgalikda zarba!',
    replayBtn: 'Replay',
    replayTitle: 'Urush tarixi (Timelapse)',
    sandboxHint: "Bo'sh yerga bosing yoki cho'tka bilan davlat chizing!",
    sandboxBrush: "Hudud cho'tkasi",
    sandboxSpawnRival: 'Raqib yaratish',
    customName: 'Davlat nomi',
    customFlag: 'Bayroq shakli',
    customPrimary: 'Asosiy rang',
    customSecondary: '2-rang',
    customAccent: 'Belgi rangi',
    capitalLost: 'Poytaxt quladi!',
    empireBannerClose: 'Davom etish',
    emoteBtn: 'Chat',
    generalsBtn: 'Sarkarda',
    generalsTitle: 'Generallar & Sarkardalar',
    shopBtn: "Do'kon",
    shopTitle: 'Shlyapa va Aura do‘koni',
    voiceOn: 'AI Ovoz',
    truceBtn: 'Sulh (45s)',
    tradePactBtn: 'Savdo bitimi',
    propagandaBtn: 'Propaganda',
    leaderCaptured: 'Rahbar asir olindi!',
    leaderDefect: "O'z tomonimga o'tkazish",
    leaderExecute: 'Qatl etish',
    scenarioLabel: 'Ssenariy',
    mottoLabel: "G'alaba shioringiz",
    equipBtn: 'Taqish',
    equippedBtn: 'Taqilgan',
    hireBtn: 'Yollash',
    hiredBtn: 'Faol',
    empireMenu: 'Imperiya',
    tabBuild: 'Qurilish',
    tabArmy: 'Armiya',
    tabSpecial: 'Maxsus',
    vassalBtn: 'Vassal',
    ultimatumBtn: 'Ultimatum',
    saveBtn: 'Saqlash',
    loadBtn: 'Yuklash',
    savedToast: "O'yin saqlandi!",
    loadedToast: "Saqlangan o'yin yuklandi!",
    autoAiBtn: 'Avto General',
    upgradeToast: 'Daraja oshirildi: Lv',
    blockadeLabel: 'Blokada',
    winChance: "G'alaba",
  },
  en: {
    gameTitle: 'Worldball Conquest',
    subtitle: 'Command a nation across live regional & world maps',
    pickCountry: 'Choose Country',
    pickMap: 'Map',
    searchCountry: 'Search country...',
    playerName: 'Commander',
    difficulty: 'Difficulty',
    easy: 'Easy',
    normal: 'Normal',
    hard: 'Hard',
    startGame: 'Start Game',
    alive: 'alive',
    land: 'Land',
    troops: 'Troops',
    gold: 'Gold',
    attackSend: 'Send',
    onFronts: 'Front',
    ofWorld: 'map',
    war: 'War',
    ally: 'Ally',
    allied: 'Allied',
    missile: 'Missile',
    attack: 'Attack',
    cancel: 'Cancel',
    paused: 'Paused',
    resume: 'Resume',
    restart: 'Restart',
    changeCountry: 'Map / Country',
    victoryTitle: 'Victory!',
    defeatTitle: 'Defeated',
    victoryDesc: 'Your empire conquered the map!',
    defeatDesc: 'Your nation fell. Try another campaign!',
    finalRank: 'Rank',
    peakLand: 'Peak Land',
    conquered: 'Conquered',
    timePlayed: 'Time',
    missiles: 'Missiles',
    playAgain: 'Play Again',
    news: 'News',
    declaredWar: 'war on',
    tookOver: 'took',
    alliedWith: 'allied',
    launchedMissile: 'missile:',
    launchedNuke: 'NUKE:',
    launchedJet: 'airstrike:',
    jointAttackNews: 'joint push:',
    tradeNews: 'trade:',
    wins: 'wins',
    best: 'best',
    hintDesktop: 'Click neighbor to attack · Drag to pan · Scroll to zoom',
    placeOnOwn: 'Click your own territory',
    placeOnCoast: 'Click a coastal tile you own',
    placeOnWater: 'Click ocean or sea water',
    placeOnEnemy: 'Click any enemy territory',
    notEnoughGold: 'Not enough gold!',
    shieldActive: 'Shield active (20s)!',
    allyBlock: 'Allied! Break pact to attack.',
    menu: 'Menu',
    fitMap: 'Fit Map',
    focusMe: 'Focus Me',
    you: 'You',
    showBoard: 'Board',
    hideBoard: 'Hide',
    showNews: 'News',
    sendTroops: '+Troops',
    sendGold: '+5K',
    jointAttack: 'Attack Together!',
    noWarTarget: 'Attack an enemy first!',
    aidSentTroops: 'Troops dispatched!',
    aidSentGold: '+5K gold sent!',
    jointAttackSent: 'Ally launched an attack!',
    needMoreTroops: 'Not enough troops!',
    soloMode: 'Solo',
    onlineMode: 'Online',
    createRoom: 'Create Room',
    joinRoom: 'Join',
    roomCode: 'Room code',
    copyLink: 'Copy invite link',
    linkCopied: 'Invite link copied!',
    waitingHost: 'Waiting for host to start...',
    playersInRoom: 'Players in room',
    leaveRoom: 'Leave',
    startMatch: 'Start Match',
    connecting: 'Connecting...',
    chatPlaceholder: 'Message...',
    hostBadge: 'Host',
    tradeLabel: 'Trade',
    modeClassic: 'Modern',
    modeMedieval: 'Medieval',
    modeSandbox: 'Sandbox',
    techBtn: 'Tech',
    techTitle: 'Research Tech Tree',
    techAttack: 'Tank & Attack',
    techGrowth: 'Troop Growth',
    techWeapons: 'Missile Cost',
    techDefense: 'Defense & SAM',
    planArrows: 'Plan',
    planStop: 'Execute',
    planHint: 'Draw pincer arrows on map (clock pauses!)',
    clearArrows: 'Clear',
    coalitionBtn: 'Coalition',
    coalitionCreate: 'Form Bloc',
    coalitionJoinHint: 'Form an alliance first',
    coalitionAttack: 'Coalition Strike!',
    replayBtn: 'Replay',
    replayTitle: 'War Timelapse Replay',
    sandboxHint: 'Click empty land or paint borders with the brush!',
    sandboxBrush: 'Land Brush',
    sandboxSpawnRival: 'Spawn Rival',
    customName: 'Nation Name',
    customFlag: 'Flag Pattern',
    customPrimary: 'Primary Color',
    customSecondary: '2nd Color',
    customAccent: 'Emblem Color',
    capitalLost: 'Capital fell!',
    empireBannerClose: 'Continue',
    emoteBtn: 'Chat',
    generalsBtn: 'Generals',
    generalsTitle: 'Commanders & Generals',
    shopBtn: 'Shop',
    shopTitle: 'Hat & Aura Shop',
    voiceOn: 'AI Voice',
    truceBtn: 'Truce (45s)',
    tradePactBtn: 'Trade Pact',
    propagandaBtn: 'Propaganda',
    leaderCaptured: 'Leader Captured!',
    leaderDefect: 'Recruit / Defect',
    leaderExecute: 'Execute',
    scenarioLabel: 'Scenario',
    mottoLabel: 'Victory Motto',
    equipBtn: 'Equip',
    equippedBtn: 'Active',
    hireBtn: 'Hire',
    hiredBtn: 'Active',
    empireMenu: 'Empire',
    tabBuild: 'Build',
    tabArmy: 'Army',
    tabSpecial: 'Special',
    vassalBtn: 'Vassal',
    ultimatumBtn: 'Ultimatum',
    saveBtn: 'Save',
    loadBtn: 'Load',
    savedToast: 'Campaign saved!',
    loadedToast: 'Campaign loaded!',
    autoAiBtn: 'Auto General',
    upgradeToast: 'Upgraded: Lv',
    blockadeLabel: 'Blockade',
    winChance: 'Win',
  },
} as const;

export const REACTION_LINES: Record<
  Lang,
  Record<'attack' | 'panic' | 'win' | 'nuke' | 'ally' | 'aid' | 'joint', string[]>
> = {
  uz: {
    attack: ['Ol!', 'Hujum!', 'Oldinga!', 'Ur!'],
    panic: ['Voy!', 'Yordam!', "To'xta!", 'Aaa!'],
    win: ['GG!', 'Urra!', 'Bizniki!', "Zo'r!"],
    nuke: ['BOOM!', 'YADRO!', "Qo'rqinchli!"],
    ally: ["Do'st!", 'Tinchlik!', 'Ok!'],
    aid: ['Rahmat!', "Zo'r yordam!", 'Gap yo\'q!'],
    joint: ['Ketdik!', 'Birga!', 'Hujumga!'],
  },
  en: {
    attack: ['Charge!', 'Attack!', 'Push!', 'Go!'],
    panic: ['Help!', 'Whoa!', 'Nooo!', 'Stop!'],
    win: ['GG!', 'Easy!', 'Ours!', 'Nice!'],
    nuke: ['BOOM!', 'NUKE!', 'Run!'],
    ally: ['Ally!', 'Peace!', 'Deal!'],
    aid: ['Thanks!', 'Big help!', 'Awesome!'],
    joint: ['On it!', 'Together!', 'Rolling!'],
  },
};

export function formatShort(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2)}M`;
  if (abs >= 100_000) return `${Math.round(n / 1000)}K`;
  if (abs >= 10_000) return `${(n / 1000).toFixed(1)}K`;
  if (abs >= 1_000) return `${(n / 1000).toFixed(1)}K`;
  return `${Math.round(n)}`;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

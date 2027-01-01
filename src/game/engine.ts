import { sound } from './audio';
import { savePrefs } from './storage';
import {
  BUILDING_DEFS,
  Boat,
  BridgeLink,
  BuildingInstance,
  BuildingType,
  CapturedLeaderEvent,
  CoalitionInfo,
  CustomFlagConfig,
  Difficulty,
  EmpireRiseEvent,
  Explosion,
  FighterJet,
  FloatingText,
  GameMode,
  GamePhase,
  HudSnapshot,
  Lang,
  MapPresetId,
  MarchingArmy,
  Missile,
  Nation,
  NewsItem,
  ParatrooperDrop,
  Particle,
  REACTION_LINES,
  RadiationZone,
  ReplayFrame,
  ResourceNode,
  SandboxBrushTool,
  ShellTracer,
  SpeechBubble,
  TacticalArrow,
  TankUnit,
  TechState,
  TradeConvoy,
  TrainUnit,
  UI_TEXT,
  formatShort,
} from './types';
import {
  COSMETIC_SHOP,
  CosmeticId,
  GENERALS,
  GeneralId,
  SCENARIOS,
  ScenarioId,
  getLeaderForNation,
} from './content';
import {
  DEFAULT_CUSTOM_FLAG,
  TECH_COSTS,
  buildEmpireRiseEvent,
  getCapitalName,
  registerCustomFlag,
} from './empires';
import { GameSyncAction } from './multiplayer';
import { calcMatchFeruzaReward } from './shop';
import {
  PRODUCED_UNIT_SET,
  ProducedUnitId,
  calcProductionDuration,
  getProductionRecipe,
} from './production';
import { GRID_H, GRID_W, WorldMapData, cloneFreshNations, cloneMapData, getWorldMap } from './worldMap';

interface AttackWave {
  id: number;
  attackerId: number;
  defenderId: number;
  troops: number;
  frontier: number[];
  inFrontier: Uint8Array;
  lastFxTime: number;
  lostAccum: number;
  frontX: number;
  frontY: number;
}

export interface CameraState {
  cx: number;
  cy: number;
  zoom: number;
}

const OCEAN_BANDS: Array<[number, number, number]> = [
  [0, 0, 0],
  [84, 158, 240], // crisp bright shallow coast glow
  [44, 96, 208], // smooth shelf
  [30, 68, 184], // royal mid blue
  [24, 54, 164], // deep cobalt
  [20, 46, 150], // rich indigo sea
  [18, 42, 142], // deep ocean
  [17, 38, 136], // open ocean
];

export class GameEngine {
  public mapId: MapPresetId = 'world';
  public mapData: WorldMapData;
  public readonly mapCanvas: HTMLCanvasElement;
  private readonly mapCtx: CanvasRenderingContext2D;
  private readonly imageData: ImageData;
  private readonly pixels: Uint8ClampedArray;
  private readonly terrainNoise: Int8Array;
  private scorchMask: Float32Array;

  public owners: Uint16Array;
  public nations: Nation[] = [];
  public buildings: BuildingInstance[] = [];
  public waves: AttackWave[] = [];
  public boats: Boat[] = [];
  public tanks: TankUnit[] = [];
  public jets: FighterJet[] = [];
  public missiles: Missile[] = [];
  public tradeConvoys: TradeConvoy[] = [];
  public radiationZones: RadiationZone[] = [];
  public speechBubbles: SpeechBubble[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public explosions: Explosion[] = [];
  public news: NewsItem[] = [];
  public remoteIsos = new Set<string>();
  public onLocalAction: ((action: GameSyncAction) => void) | null = null;
  private isApplyingRemote = false;
  private humanIds = new Set<number>();
  private lastWarTargetId = 0;
  private tradeSpawnTimer = 4.0;

  // 3 Modes & new gameplay systems
  public mode: GameMode = 'classic';
  public customFlag: CustomFlagConfig = { ...DEFAULT_CUSTOM_FLAG };
  public sandboxBrush = false;
  public sandboxFounded = false;
  public planningMode = false;
  public arrows: TacticalArrow[] = [];
  public occupiedTiles = new Map<number, number>(); // idx -> attackerId for diagonal war stripes
  public tech: TechState = { attack: 0, growth: 0, weapons: 0, defense: 0 };
  public empireRise: EmpireRiseEvent | null = null;
  public coalitionName: string | null = null;
  public replayFrames: ReplayFrame[] = [];
  public marchingArmies: MarchingArmy[] = [];
  public paratroopers: ParatrooperDrop[] = [];
  public resourceNodes: ResourceNode[] = [];
  public trains: TrainUnit[] = [];
  public bridges: BridgeLink[] = [];
  public shellTracers: ShellTracer[] = [];
  public clashMarkers: Array<{ x: number; y: number; life: number; maxLife: number }> = [];
  public scenario: ScenarioId = 'modern';
  public activeGeneral: GeneralId | null = null;
  public satelliteTimer = 0;
  public capturedLeader: CapturedLeaderEvent | null = null;
  public sandboxTool: SandboxBrushTool = 'land';
  public customMotto = '';
  public equippedHat = '';
  public equippedAura = '';
  public unlockedCosmetics = new Set<string>(['doppi']);
  public mapVersion = 1;
  public autoGeneralOn = false;
  public nightMode = false;
  public blockadedPorts = new Set<number>();
  // Nation strategic resources & factory stockpile (no infinite unit spam!)
  public oil = 60;
  public iron = 60;
  public oilRate = 4;
  public ironRate = 4;
  public stockpile: Record<ProducedUnitId, number> = {
    tank: 1,
    jet: 1,
    warship: 1,
    submarine: 0,
    paratrooper: 1,
  };
  public factoryQueue: Array<{ unit: ProducedUnitId; progress: number; duration: number }> = [];
  public factoryAutoFocus: 'off' | ProducedUnitId = 'off';
  public unitsBuilt = 0;
  public battlesWon = 0;
  public goldEarned = 0;
  public lastFeruzaEarned = 0;
  public lastFeruzaBreakdown: string[] = [];
  private static readonly STRATEGIC_POINTS: Array<{
    id: string;
    name: Record<Lang, string>;
    gx: number;
    gy: number;
    bonusGold: number;
  }> = [
    { id: 'bosfor', name: { uz: 'Bosfor bo‘g‘ozi', en: 'Bosphorus Strait' }, gx: 372, gy: 87, bonusGold: 180 },
    { id: 'suez', name: { uz: 'Suvaysh kanali', en: 'Suez Canal' }, gx: 378, gy: 106, bonusGold: 190 },
    { id: 'panama', name: { uz: 'Panama kanali', en: 'Panama Canal' }, gx: 178, gy: 144, bonusGold: 170 },
    { id: 'malacca', name: { uz: 'Malakka bo‘g‘ozi', en: 'Malacca Strait' }, gx: 500, gy: 155, bonusGold: 185 },
  ];
  private autoAiTimer = 3.5;
  private replayTimer = 0;
  private rebelTimer = 28;
  private rivalCounter = 0;
  private trainRefreshTimer = 1.5;

  public phase: GamePhase = 'title';
  public difficulty: Difficulty = 'normal';
  public lang: Lang = 'uz';
  public speed: 1 | 2 = 1;
  public speedLocked = false;
  public nationAvatars = new Map<string, { avatarId: string; avatarPhoto: string; frame: string }>();
  public gameTime = 0;
  public attackRatio = 0.25;
  public activeTool: BuildingType | null = null;
  public playerId = 0;
  public playerName = 'Commander';
  public selectedNationId = 0;
  public hoveredNationId = 0;
  public hoverGx = -1;
  public hoverGy = -1;
  public screenFlash = 0;

  public camera: CameraState = { cx: GRID_W / 2, cy: GRID_H / 2, zoom: 1 };
  public targetCamera: CameraState = { cx: GRID_W / 2, cy: GRID_H / 2, zoom: 1 };

  private simAccum = 0;
  private nextId = 1;
  private peakPlayerPct = 0;
  private missilesFired = 0;
  private toast: { text: string; color: string; id: number; until: number } | null = null;
  private lastHudEmit = 0;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private dirtyTiles = new Set<number>();
  private screenShake = 0;

  constructor(onHudUpdate: (snap: HudSnapshot) => void, initialMap: MapPresetId = 'world') {
    this.onHudUpdate = onHudUpdate;
    this.mapId = initialMap;
    this.mapData = cloneMapData(getWorldMap(initialMap));
    this.owners = new Uint16Array(this.mapData.initialOwners);
    this.scorchMask = new Float32Array(GRID_W * GRID_H);

    this.mapCanvas = document.createElement('canvas');
    this.mapCanvas.width = GRID_W;
    this.mapCanvas.height = GRID_H;
    const ctx = this.mapCanvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.mapCtx = ctx;
    this.imageData = ctx.createImageData(GRID_W, GRID_H);
    this.pixels = this.imageData.data;

    // Keep clean satin colors — zero muddy grain
    this.terrainNoise = new Int8Array(GRID_W * GRID_H);

    this.resetWorld('860', 'normal', 'Commander', true, initialMap);
  }

  public getScreenShake(): number {
    return this.screenShake;
  }

  public getNationById(id: number): Nation | undefined {
    if (id <= 0 || id > this.nations.length) return undefined;
    return this.nations[id - 1];
  }

  public getBuildingCost(type: BuildingType, nation?: Nation): number {
    const def = BUILDING_DEFS.find((d) => d.id === type)!;
    const n = nation ?? this.getNationById(this.playerId);
    if (!n) return def.baseCost;
    let count = 0;
    if (type === 'city') count = n.cities;
    else if (type === 'factory') count = n.factories;
    else if (type === 'port') count = n.ports;
    else if (type === 'fort') count = n.forts;
    else if (type === 'sam') count = n.sams;
    let cost = def.baseCost + count * def.costStep;
    if (n.empireFormed && (type === 'city' || type === 'factory')) cost *= 0.8;
    if (n.isPlayer && (type === 'missile' || type === 'nuke') && this.tech.weapons > 0) {
      cost *= Math.max(0.45, 1 - this.tech.weapons * 0.15);
    }
    return Math.round(cost);
  }

  public showToast(text: string, color = '#facc15', durationSec = 2.2) {
    this.toast = { text, color, id: this.nextId++, until: performance.now() + durationSec * 1000 };
    this.emitHud(true);
  }

  public switchMapPreview(presetId: MapPresetId, favoriteIso = '860') {
    this.resetWorld(favoriteIso, this.difficulty, this.playerName, true, presetId);
  }

  public resetWorld(
    playerIso: string,
    difficulty: Difficulty,
    playerName: string,
    stayOnTitle = false,
    mapId: MapPresetId = this.mapId
  ) {
    this.mapId = mapId;
    this.mapData = cloneMapData(getWorldMap(mapId));
    this.mapVersion++;
    this.blockadedPorts.clear();
    this.autoAiTimer = 4.0;
    this.difficulty = difficulty;
    this.playerName = playerName.trim() || 'Commander';
    this.owners = new Uint16Array(this.mapData.initialOwners);
    this.scorchMask = new Float32Array(GRID_W * GRID_H);
    this.nations = cloneFreshNations(this.mapData);
    this.buildings = [];
    this.waves = [];
    this.boats = [];
    this.tanks = [];
    this.jets = [];
    this.missiles = [];
    this.tradeConvoys = [];
    this.radiationZones = [];
    this.speechBubbles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.explosions = [];
    this.news = [];
    this.arrows = [];
    this.occupiedTiles.clear();
    this.replayFrames = [];
    this.empireRise = null;
    this.coalitionName = null;
    this.planningMode = false;
    this.sandboxBrush = false;
    this.sandboxFounded = false;
    this.sandboxTool = 'land';
    this.tech = { attack: 0, growth: 0, weapons: 0, defense: 0 };
    this.marchingArmies = [];
    this.paratroopers = [];
    this.resourceNodes = [];
    this.trains = [];
    this.bridges = [];
    this.shellTracers = [];
    this.clashMarkers = [];
    this.satelliteTimer = 0;
    this.capturedLeader = null;
    this.activeGeneral = null;
    this.replayTimer = 0;
    this.rebelTimer = 28;
    this.rivalCounter = 0;
    this.trainRefreshTimer = 1.0;
    this.gameTime = 0;
    this.activeTool = null;
    this.selectedNationId = 0;
    this.lastWarTargetId = 0;
    this.tradeSpawnTimer = 3.5;
    this.peakPlayerPct = 0;
    this.missilesFired = 0;
    this.screenFlash = 0;
    this.screenShake = 0;
    this.dirtyTiles.clear();
    this.humanIds.clear();
    this.oil = 60;
    this.iron = 60;
    this.oilRate = 4;
    this.ironRate = 4;
    this.stockpile = {
      tank: 1,
      jet: 1,
      warship: 1,
      submarine: 0,
      paratrooper: 1,
    };
    this.factoryQueue = [];
    this.factoryAutoFocus = 'off';
    this.unitsBuilt = 0;
    this.battlesWon = 0;
    this.goldEarned = 0;
    this.lastFeruzaEarned = 0;
    this.lastFeruzaBreakdown = [];

    if (this.mode === 'sandbox') {
      // Empty unclaimed land sandbox! Player builds their own nation from scratch
      this.owners.fill(0);
      const customIso = 'CUSTOM_PLAYER';
      registerCustomFlag(customIso, this.customFlag);
      const rgb = this.hexToRgb(this.customFlag.primaryColor);
      const pNation: Nation = {
        id: 1,
        iso: customIso,
        name: this.customFlag.name || 'My Nation',
        nameUz: this.customFlag.name || 'Mening Davlatim',
        color: this.customFlag.primaryColor,
        rgb,
        borderRgb: [Math.max(0, rgb[0] - 48), Math.max(0, rgb[1] - 48), Math.max(0, rgb[2] - 48)],
        tiles: 0,
        initialTiles: 1,
        troops: 26000,
        maxTroops: 45000,
        troopRate: 420,
        gold: 55000,
        goldRate: 300,
        alive: true,
        isPlayer: true,
        centroidX: GRID_W / 2,
        centroidY: GRID_H / 2,
        sumX: 0,
        sumY: 0,
        cities: 1,
        factories: 1,
        ports: 0,
        forts: 0,
        sams: 0,
        shieldTimer: 0,
        mood: 'happy',
        moodTimer: 0,
        aggression: 0.3,
        lastAiTick: 99,
        atWarWith: new Map(),
        allies: new Map(),
        troopsOnFronts: 0,
        conqueredCount: 0,
        coastalCount: 0,
        customFlag: { ...this.customFlag },
        capitalName: this.customFlag.name || 'Poytaxt',
        capitalAlive: false,
      };
      this.nations = [pNation];
      this.playerId = 1;
      this.humanIds.add(1);
      this.sandboxBrush = true;
      this.phase = stayOnTitle ? 'title' : 'playing';
      this.repaintFullMap();
      this.camera = { cx: GRID_W / 2, cy: GRID_H / 2, zoom: 1.08 };
      this.targetCamera = { ...this.camera };
      this.emitHud(true);
      return;
    }

    const targetPlayer =
      this.nations.find((n) => n.iso === playerIso) ||
      this.nations.find((n) => n.iso === '860') ||
      this.nations[0];

    this.playerId = targetPlayer.id;
    this.humanIds.add(targetPlayer.id);
    for (const rIso of this.remoteIsos) {
      const rn = this.nations.find((n) => n.iso === rIso);
      if (rn) this.humanIds.add(rn.id);
    }

    const diffEnemyMult = difficulty === 'easy' ? 0.85 : difficulty === 'hard' ? 1.28 : 1.06;
    const diffPlayerMult = difficulty === 'easy' ? 1.25 : difficulty === 'hard' ? 0.96 : 1.05;

    for (const n of this.nations) {
      n.isPlayer = n.id === this.playerId;
      const isHuman = this.humanIds.has(n.id);
      const baseCap = this.calcMaxTroops(n);
      n.maxTroops = baseCap;
      if (isHuman) {
        n.troops = Math.round(baseCap * 0.56 * Math.min(1.15, diffPlayerMult));
        n.gold = difficulty === 'easy' ? 40000 : difficulty === 'hard' ? 22000 : 30000;
      } else {
        // Balanced starting armies so neighbors actually resist instead of collapsing instantly
        n.troops = Math.round(baseCap * (0.55 + Math.random() * 0.19) * diffEnemyMult);
        n.gold = Math.round((12000 + Math.sqrt(n.tiles) * 1650) * diffEnemyMult);
      }
      n.mood = isHuman ? 'happy' : 'neutral';
      // Shorter grace period (4–10s) so the world wakes up with lively competition
      n.lastAiTick = 4.0 + Math.random() * 6.0;
      n.aggression = 0.26 + Math.random() * 0.34;
      // Assign Capital Star coordinates & city name
      n.capitalX = n.centroidX;
      n.capitalY = n.centroidY;
      n.capitalName = getCapitalName(n.iso, this.lang === 'uz' ? n.nameUz : n.name);
      n.capitalAlive = true;
      n.empireFormed = false;
      n.truceWith = new Map();
      n.tradePactWith = new Map();
      n.unrest = 0;

      // Apply Historical Scenario bonuses
      const scen = SCENARIOS.find((s) => s.id === this.scenario);
      if (scen) {
        if (this.scenario === 'grand_war') {
          n.troops = Math.round(n.troops * 1.45);
          n.gold = Math.round(n.gold * 1.35);
        } else if (scen.boostIsos.includes(n.iso)) {
          n.troops = Math.round(n.troops * 1.55);
          n.gold = Math.round(n.gold * 1.5);
          n.cities += 1;
        }
      }
    }

    // Spawn strategic Resource Mines (Oil, Gold, Iron) on real land tiles
    this.spawnResourceNodes();

    this.phase = stayOnTitle ? 'title' : 'playing';
    this.repaintFullMap();
    this.recordReplayFrame();

    if (!stayOnTitle) {
      const zoom =
        mapId === 'world'
          ? targetPlayer.tiles < 350 ? 2.1 : targetPlayer.tiles < 1100 ? 1.7 : 1.25
          : 1.05;
      this.camera = { cx: targetPlayer.centroidX, cy: targetPlayer.centroidY, zoom };
      this.targetCamera = { ...this.camera };
      savePrefs({
        favoriteIso: targetPlayer.iso,
        favoriteMap: mapId,
        difficulty,
        playerName: this.playerName,
      });
    } else {
      this.camera = {
        cx: mapId === 'world' ? GRID_W * 0.56 : GRID_W / 2,
        cy: mapId === 'world' ? GRID_H * 0.44 : GRID_H / 2,
        zoom: 1.0,
      };
      this.targetCamera = { ...this.camera };
    }

    this.emitHud(true);
  }

  public startFromTitle(
    playerIso: string,
    difficulty: Difficulty,
    playerName: string,
    mapId: MapPresetId,
    mode: GameMode = this.mode,
    customFlag?: CustomFlagConfig,
    scenario: ScenarioId = 'modern',
    customMotto = ''
  ) {
    this.mode = mode;
    this.scenario = scenario;
    this.customMotto = customMotto.trim().slice(0, 60);
    if (customFlag) this.customFlag = { ...customFlag };
    this.resetWorld(playerIso, difficulty, playerName, false, mapId);
    sound.playDrum();
    sound.startMusic(this.mode === 'medieval' ? 'medieval' : 'peace');
  }

  private hexToRgb(hex: string): [number, number, number] {
    const clean = hex.replace('#', '');
    const n = parseInt(clean.length === 6 ? clean : '38bdf8', 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  public setMode(mode: GameMode) {
    this.mode = mode;
    this.repaintFullMap();
    this.emitHud(true);
  }

  public upgradeTech(branch: keyof TechState) {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive) return;
    const lvl = this.tech[branch];
    if (lvl >= 3) return;
    const cost = TECH_COSTS[lvl];
    if (p.gold < cost) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
      return;
    }
    p.gold -= cost;
    this.tech[branch] = lvl + 1;
    sound.playBuild();
    this.addReaction(p, 'win', 0.9);
    this.showToast(`${branch.toUpperCase()} Lv.${lvl + 1}!`, '#38bdf8');
    this.emitHud(true);
  }

  public togglePlanningMode() {
    this.planningMode = !this.planningMode;
    this.emitHud(true);
  }

  public addTacticalArrow(points: Array<{ x: number; y: number }>) {
    if (points.length < 2) return;
    const label = `${this.lang === 'uz' ? 'Armiya' : 'Army'} ${this.arrows.length + 1}`;
    this.arrows.push({
      id: this.nextId++,
      label,
      points,
      color: this.arrows.length % 2 === 0 ? '#fde047' : '#38bdf8',
      ownerId: this.playerId,
      active: true,
    });
    if (this.arrows.length > 4) this.arrows.shift();
    sound.playBuild();
    this.emitHud(true);
  }

  public clearArrows() {
    this.arrows = [];
    this.emitHud(true);
  }

  public executePlannedArrows() {
    this.planningMode = false;
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive) {
      this.emitHud(true);
      return;
    }
    const launched = new Set<number>();
    const activeArrows = [...this.arrows];
    for (const arrow of activeArrows) {
      if (arrow.points.length < 2) continue;
      // Spawn a REAL Marching Army that physically marches along the drawn curved arrow path!
      const troopsAllocated = Math.max(1800, Math.round(p.troops * Math.max(0.14, this.attackRatio / Math.max(1, activeArrows.length))));
      if (p.troops > 2200) {
        p.troops = Math.max(0, p.troops - troopsAllocated);
        this.marchingArmies.push({
          id: this.nextId++,
          ownerId: p.id,
          label: arrow.label,
          points: arrow.points.map((pt) => ({ ...pt })),
          progress: 0,
          x: arrow.points[0].x,
          y: arrow.points[0].y,
          angle: 0,
          troops: troopsAllocated,
          color: arrow.color,
        });
      }
      const tip = arrow.points[arrow.points.length - 1];
      const gx = Math.max(0, Math.min(GRID_W - 1, Math.floor(tip.x)));
      const gy = Math.max(0, Math.min(GRID_H - 1, Math.floor(tip.y)));
      const tgtId = this.owners[gy * GRID_W + gx];
      if (tgtId > 0 && tgtId !== p.id && !p.allies.has(tgtId) && !launched.has(tgtId)) {
        this.launchAttack(p.id, tgtId, Math.max(0.18, this.attackRatio * 0.7), gx, gy);
        launched.add(tgtId);
      }
    }
    if (activeArrows.length > 0) {
      sound.playDrum();
      this.addReaction(p, 'attack', 1);
    }
    this.emitHud(true);
  }

  public setSandboxTool(tool: SandboxBrushTool) {
    this.sandboxTool = tool;
    this.sandboxBrush = true;
    this.emitHud(true);
  }

  public toggleSandboxBrush() {
    this.sandboxBrush = !this.sandboxBrush;
    this.emitHud(true);
  }

  public paintSandboxLand(gx: number, gy: number, radius = 6) {
    if (this.mode !== 'sandbox') return;
    const p = this.getNationById(this.playerId);
    if (!p) return;
    const cx = Math.floor(gx);
    const cy = Math.floor(gy);

    // Sandbox+ building placement mode (free cities & forts)
    if (this.sandboxTool === 'city' || this.sandboxTool === 'fort') {
      const idx = cy * GRID_W + cx;
      if (cx >= 0 && cx < GRID_W && cy >= 0 && cy < GRID_H && this.mapData.landMask[idx]) {
        if (!this.buildings.some((b) => Math.hypot(b.gx - cx, b.gy - cy) < 2.5)) {
          this.buildings.push({ id: this.nextId++, type: this.sandboxTool, ownerId: p.id, gx: cx, gy: cy });
          if (this.sandboxTool === 'city') p.cities++;
          else p.forts++;
          sound.playBuild();
          this.emitHud(true);
        }
      }
      return;
    }

    let painted = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > radius * radius) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
        const idx = ny * GRID_W + nx;
        if (this.sandboxTool === 'water') {
          if (this.mapData.landMask[idx]) {
            const old = this.owners[idx];
            if (old > 0) this.transferTile(idx, 0, old);
            this.mapData.landMask[idx] = 0;
            this.markDirty(idx);
            painted++;
          }
          continue;
        }
        if (!this.mapData.landMask[idx]) {
          this.mapData.landMask[idx] = 1;
          this.markDirty(idx);
        }
        const old = this.owners[idx];
        if (old !== p.id) {
          this.transferTile(idx, p.id, old);
          painted++;
        }
      }
    }
    if (painted > 0) {
      this.mapVersion++;
      if (!this.sandboxFounded && this.sandboxTool === 'land') {
        this.sandboxFounded = true;
        p.capitalX = cx + 0.5;
        p.capitalY = cy + 0.5;
        p.capitalAlive = true;
        this.buildings.push({ id: this.nextId++, type: 'city', ownerId: p.id, gx: cx, gy: cy, level: 1 });
        sound.playBuild();
      }
      this.flushDirtyTiles();
      this.emitHud(false);
    }
  }

  public spawnSandboxRival() {
    if (this.mode !== 'sandbox') return;
    // Find unclaimed land tile
    let rx = -1;
    let ry = -1;
    for (let tries = 0; tries < 250; tries++) {
      const tx = (Math.random() * GRID_W) | 0;
      const ty = (Math.random() * GRID_H) | 0;
      const idx = ty * GRID_W + tx;
      if (this.mapData.landMask[idx] && this.owners[idx] === 0) {
        rx = tx;
        ry = ty;
        break;
      }
    }
    if (rx < 0) return;

    this.rivalCounter++;
    const palette = ['#ef4444', '#a855f7', '#10b981', '#f97316', '#ec4899', '#06b6d4'];
    const names = ['Qirollik', 'Sultonlik', 'Xonlik', 'Respublika', 'Imperiya', 'Amirlik'];
    const col = palette[(this.rivalCounter - 1) % palette.length];
    const rIso = `RIVAL_${this.rivalCounter}`;
    registerCustomFlag(rIso, {
      name: `${names[(this.rivalCounter - 1) % names.length]} #${this.rivalCounter}`,
      primaryColor: col,
      secondaryColor: '#f8fafc',
      accentColor: '#facc15',
      pattern: this.rivalCounter % 2 === 0 ? 'cross' : 'star',
    });
    const id = this.nations.length + 1;
    const rgb = this.hexToRgb(col);
    const rival: Nation = {
      id,
      iso: rIso,
      name: `Kingdom #${this.rivalCounter}`,
      nameUz: `${names[(this.rivalCounter - 1) % names.length]} #${this.rivalCounter}`,
      color: col,
      rgb,
      borderRgb: [Math.max(0, rgb[0] - 48), Math.max(0, rgb[1] - 48), Math.max(0, rgb[2] - 48)],
      tiles: 0,
      initialTiles: 1,
      troops: 22000,
      maxTroops: 40000,
      troopRate: 300,
      gold: 18000,
      goldRate: 180,
      alive: true,
      isPlayer: false,
      centroidX: rx + 0.5,
      centroidY: ry + 0.5,
      sumX: 0,
      sumY: 0,
      cities: 1,
      factories: 0,
      ports: 0,
      forts: 0,
      sams: 0,
      shieldTimer: 0,
      mood: 'angry',
      moodTimer: 0,
      aggression: 0.45,
      lastAiTick: 6,
      atWarWith: new Map(),
      allies: new Map(),
      troopsOnFronts: 0,
      conqueredCount: 0,
      coastalCount: 0,
      capitalX: rx + 0.5,
      capitalY: ry + 0.5,
      capitalName: `Qal'a ${this.rivalCounter}`,
      capitalAlive: true,
    };
    this.nations.push(rival);
    for (let dy = -9; dy <= 9; dy++) {
      for (let dx = -9; dx <= 9; dx++) {
        if (dx * dx + dy * dy > 81) continue;
        const nx = rx + dx;
        const ny = ry + dy;
        if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
        const idx = ny * GRID_W + nx;
        if (this.mapData.landMask[idx] && this.owners[idx] === 0) {
          this.transferTile(idx, id, 0);
        }
      }
    }
    this.flushDirtyTiles();
    sound.playBuild();
    this.showToast(`${this.displayName(rival)}!`, col);
    this.emitHud(true);
  }

  public formCoalition(customName?: string) {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive) return;
    if (p.allies.size === 0) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].coalitionJoinHint, '#fb923c');
      return;
    }
    this.coalitionName = customName || (this.lang === 'uz' ? 'Turon Ittifoqi' : 'Grand Coalition');
    p.coalitionName = this.coalitionName;
    for (const allyId of p.allies.keys()) {
      const a = this.getNationById(allyId);
      if (a) a.coalitionName = this.coalitionName;
    }
    sound.playAlly();
    this.pushNews('coalition', p);
    this.showToast(`${this.coalitionName}!`, '#38bdf8');
    this.emitHud(true);
  }

  public coalitionStrike() {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive || !this.coalitionName) return;
    const enemy = this.getPlayerWarTarget();
    if (!enemy) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].noWarTarget, '#fb923c');
      return;
    }
    let count = 0;
    for (const allyId of p.allies.keys()) {
      const a = this.getNationById(allyId);
      if (a && a.alive && allyId !== enemy.id) {
        a.allies.delete(enemy.id);
        enemy.allies.delete(a.id);
        if (this.launchAttack(a.id, enemy.id, 0.25)) {
          this.addReaction(a, 'joint', 1);
          count++;
        }
      }
    }
    if (count > 0) {
      sound.playAttack();
      this.pushNews('joint', p, enemy);
      this.showToast(UI_TEXT[this.lang].jointAttackSent, '#4ade80');
    }
    this.emitHud(true);
  }

  public sendEmote(text: string) {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive) return;
    const clean = text.trim().slice(0, 26);
    if (!clean) return;
    this.speechBubbles = this.speechBubbles.filter((b) => b.nationId !== p.id);
    this.speechBubbles.push({
      id: this.nextId++,
      nationId: p.id,
      x: p.centroidX,
      y: p.centroidY,
      text: clean,
      color: '#38bdf8',
      life: 0,
      maxLife: 3.2,
    });
    if (!this.isApplyingRemote) {
      this.onLocalAction?.({ kind: 'chat', text: clean });
    }
    this.emitHud(true);
  }

  public dismissEmpireBanner() {
    this.empireRise = null;
    this.emitHud(true);
  }

  public recordReplayFrame() {
    if (this.replayFrames.length >= 60) {
      this.replayFrames.shift();
    }
    const rw = 160;
    const rh = 80;
    const data = new Uint16Array(rw * rh);
    for (let y = 0; y < rh; y++) {
      const sy = y * 4;
      for (let x = 0; x < rw; x++) {
        data[y * rw + x] = this.owners[sy * GRID_W + x * 4];
      }
    }
    const colors = new Map<number, string>();
    for (const n of this.nations) {
      colors.set(n.id, n.color);
    }
    this.replayFrames.push({ t: this.gameTime, w: rw, h: rh, data, colors });
  }

  public focusPlayer() {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive) return;
    this.targetCamera = {
      cx: p.centroidX,
      cy: p.centroidY,
      zoom: this.mapId === 'world' ? (p.tiles < 220 ? 2.5 : p.tiles < 800 ? 1.9 : 1.4) : 1.35,
    };
  }

  public fitWorld() {
    this.targetCamera = { cx: GRID_W / 2, cy: GRID_H / 2, zoom: 1 };
  }

  public togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud(true);
    }
  }

  public setSpeed(s: 1 | 2) {
    if (this.speedLocked && s === 2) {
      this.showToast(
        this.lang === 'uz' ? 'Admin 2x tezlikni bloklagan!' : 'Admin locked speed to 1x!',
        '#fb7185',
        2
      );
      return;
    }
    this.speed = s;
    this.emitHud(true);
  }

  public setSpeedLocked(locked: boolean) {
    this.speedLocked = locked;
    if (locked && this.speed === 2) this.speed = 1;
    this.emitHud(true);
  }

  public setNationAvatars(list: Array<{ iso: string; avatarId: string; avatarPhoto: string; frame: string }>) {
    this.nationAvatars.clear();
    for (const item of list) {
      this.nationAvatars.set(item.iso, {
        avatarId: item.avatarId,
        avatarPhoto: item.avatarPhoto,
        frame: item.frame,
      });
    }
  }

  public getAvailableAiNations(): Nation[] {
    return this.nations
      .filter((n) => n.alive && !n.isPlayer && !this.remoteIsos.has(n.iso) && n.tiles > 4)
      .sort((a, b) => b.tiles - a.tiles)
      .slice(0, 12);
  }

  public takeOverNation(targetId: number): boolean {
    const next = this.getNationById(targetId);
    if (!next || !next.alive || this.remoteIsos.has(next.iso)) return false;
    const prev = this.getNationById(this.playerId);
    if (prev) prev.isPlayer = false;
    next.isPlayer = true;
    this.playerId = next.id;
    this.phase = 'playing';
    this.focusPlayer();
    sound.playVictory();
    this.showToast(
      this.lang === 'uz'
        ? `${this.displayName(next)} boshqaruvini qo'lga oldingiz!`
        : `Now commanding ${this.displayName(next)}!`,
      '#4ade80',
      2.6
    );
    this.emitHud(true);
    return true;
  }

  public enterSpectatorMode() {
    this.phase = 'spectating';
    this.selectedNationId = 0;
    this.showToast(
      this.lang === 'uz' ? 'Tomoshabin rejimi faollashdi' : 'Spectator mode active',
      '#38bdf8',
      2.4
    );
    this.emitHud(true);
  }

  public setAttackRatio(r: number) {
    this.attackRatio = Math.max(0.1, Math.min(1, r));
    this.emitHud(true);
  }

  public setActiveTool(tool: BuildingType | null) {
    if (tool === 'shield') {
      this.activatePlayerShield();
      return;
    }
    this.activeTool = this.activeTool === tool ? null : tool;
    this.emitHud(true);
  }

  public setLang(lang: Lang) {
    this.lang = lang;
    savePrefs({ lang });
    this.emitHud(true);
  }

  private addReaction(
    nation: Nation,
    kind: 'attack' | 'panic' | 'win' | 'nuke' | 'ally' | 'aid' | 'joint',
    chance = 0.65
  ) {
    if (Math.random() > chance) return;
    if (this.speechBubbles.some((b) => b.nationId === nation.id)) return;
    if (this.speechBubbles.length >= 6) return;
    const pool = REACTION_LINES[this.lang][kind];
    const text = pool[(Math.random() * pool.length) | 0];
    const color =
      kind === 'win'
        ? '#4ade80'
        : kind === 'nuke'
          ? '#a3e635'
          : kind === 'panic'
            ? '#fb7185'
            : kind === 'ally'
              ? '#38bdf8'
              : '#fde047';
    this.speechBubbles.push({
      id: this.nextId++,
      nationId: nation.id,
      x: nation.centroidX,
      y: nation.centroidY,
      text,
      color,
      life: 0,
      maxLife: 2.0,
    });
  }

  private spawnConfetti(x: number, y: number, count = 26) {
    const colors = ['#facc15', '#4ade80', '#38bdf8', '#fb7185', '#c084fc', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 8 + Math.random() * 20;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 8,
        size: 1.4 + Math.random() * 1.4,
        color: colors[(Math.random() * colors.length) | 0],
        alpha: 1,
        life: 0,
        maxLife: 1.4 + Math.random() * 0.8,
        kind: 'confetti',
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 10,
      });
    }
  }

  private activatePlayerShield() {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive) return;
    const cost = this.getBuildingCost('shield', p);
    if (p.gold < cost) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
      return;
    }
    p.gold -= cost;
    p.shieldTimer = 20;
    sound.playAlly();
    this.explosions.push({
      id: this.nextId++,
      x: p.centroidX,
      y: p.centroidY,
      radius: 4,
      maxRadius: 34,
      life: 0,
      maxLife: 0.75,
      kind: 'shield',
      color: '#22d3ee',
    });
    this.addReaction(p, 'ally', 1);
    this.showToast(UI_TEXT[this.lang].shieldActive, '#22d3ee');
    if (!this.isApplyingRemote) {
      this.onLocalAction?.({ kind: 'shield' });
    }
    this.emitHud(true);
  }

  public setMultiplayerRoster(remoteIsos: string[]) {
    const localPlayer = this.getNationById(this.playerId);
    const localIso = localPlayer?.iso;
    this.remoteIsos = new Set(remoteIsos.filter((iso) => iso && iso !== localIso));
    this.humanIds.clear();
    if (this.playerId > 0) this.humanIds.add(this.playerId);
    for (const iso of this.remoteIsos) {
      const rn = this.nations.find((n) => n.iso === iso);
      if (rn && rn.id !== this.playerId) this.humanIds.add(rn.id);
    }
  }

  public applyRemoteAction(fromIso: string, action: GameSyncAction) {
    const actor = this.nations.find((n) => n.iso === fromIso);
    // Strict 1-player-1-nation guard: never let a remote packet pilot the local player's country
    if (!actor || !actor.alive || actor.id === this.playerId) return;
    this.isApplyingRemote = true;
    try {
      if (action.kind === 'attack') {
        const target = this.nations.find((n) => n.iso === action.targetIso);
        if (target && target.alive) {
          this.launchAttack(actor.id, target.id, action.ratio, action.gx, action.gy);
        }
      } else if (action.kind === 'build') {
        const type = action.type as BuildingType;
        const cost = this.getBuildingCost(type, actor);
        if (actor.gold >= cost) {
          const idx = action.gy * GRID_W + action.gx;
          const ownerId = idx >= 0 && idx < this.owners.length ? this.owners[idx] : 0;
          if (type === 'missile' || type === 'nuke') {
            actor.gold -= cost;
            this.fireMissile(actor.id, action.gx + 0.5, action.gy + 0.5, type);
          } else if (type === 'tank' && ownerId > 0 && ownerId !== actor.id) {
            actor.gold -= cost;
            this.spawnTank(actor.id, ownerId, action.gx + 0.5, action.gy + 0.5);
          } else if (type === 'jet') {
            actor.gold -= cost;
            this.launchFighterJet(actor.id, action.gx + 0.5, action.gy + 0.5);
          } else if (type === 'warship') {
            actor.gold -= cost;
            this.spawnWarship(actor.id, action.gx + 0.5, action.gy + 0.5);
          } else if (
            (type === 'city' || type === 'factory' || type === 'port' || type === 'fort' || type === 'sam') &&
            ownerId === actor.id
          ) {
            actor.gold -= cost;
            this.buildings.push({ id: this.nextId++, type, ownerId: actor.id, gx: action.gx, gy: action.gy });
            if (type === 'city') actor.cities++;
            else if (type === 'factory') actor.factories++;
            else if (type === 'port') actor.ports++;
            else if (type === 'fort') actor.forts++;
            else if (type === 'sam') actor.sams++;
            actor.maxTroops = this.calcMaxTroops(actor);
          }
        }
      } else if (action.kind === 'ally') {
        const target = this.nations.find((n) => n.iso === action.targetIso);
        if (target && target.alive) {
          if (actor.allies.has(target.id)) {
            actor.allies.delete(target.id);
            target.allies.delete(actor.id);
          } else {
            const exp = this.gameTime + 45;
            actor.allies.set(target.id, exp);
            target.allies.set(actor.id, exp);
            this.pushNews('ally', actor, target);
          }
        }
      } else if (action.kind === 'aid') {
        const target = this.nations.find((n) => n.iso === action.targetIso);
        if (target && target.alive) {
          if (action.aidKind === 'troops' && actor.troops >= action.amount) {
            actor.troops -= action.amount;
            target.troops = Math.min(target.maxTroops, target.troops + action.amount);
            this.addReaction(target, 'aid', 1);
          } else if (action.aidKind === 'gold' && actor.gold >= action.amount) {
            actor.gold -= action.amount;
            target.gold += action.amount;
            this.addReaction(target, 'aid', 1);
          }
        }
      } else if (action.kind === 'joint_attack') {
        const ally = this.nations.find((n) => n.iso === action.allyIso);
        const target = this.nations.find((n) => n.iso === action.targetIso);
        if (ally && target && ally.alive && target.alive && !ally.allies.has(target.id)) {
          this.launchAttack(ally.id, target.id, 0.25);
          this.addReaction(ally, 'joint', 1);
          this.pushNews('joint', ally, target);
        }
      } else if (action.kind === 'shield') {
        const cost = this.getBuildingCost('shield', actor);
        if (actor.gold >= cost) {
          actor.gold -= cost;
          actor.shieldTimer = 20;
        }
      } else if (action.kind === 'treaty') {
        const target = this.nations.find((n) => n.iso === action.targetIso);
        if (target && target.alive) {
          this.applyTreatyBetween(actor, target, action.treatyKind, false);
        }
      } else if (action.kind === 'resource_aid') {
        const target = this.nations.find((n) => n.iso === action.targetIso);
        if (target && target.alive && action.resKind === 'gold' && actor.gold >= action.amount) {
          actor.gold -= action.amount;
          target.gold += action.amount;
          if (target.isPlayer) {
            this.showToast(
              this.lang === 'uz'
                ? `${this.displayName(actor)} sizga +${formatShort(action.amount)} oltin yubordi!`
                : `${this.displayName(actor)} sent +${formatShort(action.amount)} gold!`,
              '#fde047',
              3.2
            );
          }
          this.addReaction(target, 'aid', 1);
        }
      } else if (action.kind === 'chat') {
        this.speechBubbles = this.speechBubbles.filter((b) => b.nationId !== actor.id);
        this.speechBubbles.push({
          id: this.nextId++,
          nationId: actor.id,
          x: actor.centroidX,
          y: actor.centroidY,
          text: action.text.slice(0, 26),
          color: '#38bdf8',
          life: 0,
          maxLife: 3.6,
        });
      }
      this.emitHud(true);
    } finally {
      this.isApplyingRemote = false;
    }
  }

  private calcMaxTroops(n: Nation): number {
    // Sublinear scaling keeps giant nations (e.g. Russia) strong without becoming unbeatable 15x gods
    const scaledTiles = Math.max(1, n.tiles * 0.43);
    const base = 28000 + Math.pow(scaledTiles, 0.7) * 3900 + n.cities * 18000;
    return Math.round(base);
  }

  private calcTroopRate(n: Nation): number {
    const ratio = n.maxTroops > 0 ? n.troops / n.maxTroops : 0;
    const sweetSpot = Math.max(0.28, 1.0 - Math.pow(Math.max(0, ratio - 0.35), 1.45) * 1.1);
    let rate = (n.maxTroops * 0.017 + n.cities * 190) * sweetSpot;
    if (n.isPlayer) {
      rate *= this.difficulty === 'easy' ? 1.32 : this.difficulty === 'hard' ? 0.94 : 1.12;
      rate *= 1 + this.tech.growth * 0.2;
      if (this.activeGeneral) {
        const g = GENERALS.find((x) => x.id === this.activeGeneral);
        if (g) rate *= g.growthMult;
      }
      const railBonus = Math.min(0.6, this.trains.filter((tr) => tr.ownerId === n.id).length * 0.12);
      rate *= 1 + railBonus;
    } else if (this.difficulty === 'easy') {
      rate *= 0.78;
    } else if (this.difficulty === 'hard') {
      rate *= 1.14;
    }
    if (this.scenario === 'grand_war') rate *= 1.65;
    return Math.round(rate);
  }

  public getIncomeBreakdown(n: Nation): {
    base: number;
    tiles: number;
    cities: number;
    factories: number;
    ports: number;
    mines: number;
    diplomacy: number;
    total: number;
  } {
    let cities = 0;
    let factories = 0;
    let ports = 0;
    for (const b of this.buildings) {
      if (b.ownerId !== n.id) continue;
      const lvl = b.level ?? 1;
      if (b.type === 'factory') factories += 145 * lvl;
      else if (b.type === 'port') ports += (this.blockadedPorts.has(b.id) ? 20 : 115) * lvl;
      else if (b.type === 'city') cities += 35 * lvl;
    }
    const base = 120;
    const tiles = Math.round(n.tiles * 0.95);
    const ownedMines = this.getOwnedMines(n.id);
    const mines = ownedMines.gold * 130 + ownedMines.oil * 75 + ownedMines.iron * 45;
    let diplomacy = 0;
    if (n.isPlayer) {
      for (const other of this.nations) {
        if (other.alive && other.vassalOf === n.id) {
          diplomacy += 220 + Math.round(other.tiles * 0.45);
        }
      }
    }
    if (n.tradePactWith && n.tradePactWith.size > 0) {
      diplomacy += n.tradePactWith.size * 90;
    }
    if (n.isPlayer && this.coalitionName) {
      diplomacy += n.allies.size * 120;
    }
    if (this.mapId === 'world') {
      for (const sp of GameEngine.STRATEGIC_POINTS) {
        if (this.getChokepointOwnerId(sp.gx, sp.gy) === n.id) {
          diplomacy += sp.bonusGold;
        }
      }
    }

    let mult = 1.0;
    if (!n.isPlayer && n.vassalOf && n.vassalOf > 0) mult *= 0.72;
    if (n.isPlayer) {
      mult *= this.difficulty === 'easy' ? 1.32 : this.difficulty === 'hard' ? 0.95 : 1.15;
      if (this.activeGeneral) {
        const g = GENERALS.find((x) => x.id === this.activeGeneral);
        if (g) mult *= g.goldMult;
      }
    }
    const raw = base + tiles + cities + factories + ports + mines + diplomacy;
    return {
      base: Math.round(base * mult),
      tiles: Math.round(tiles * mult),
      cities: Math.round(cities * mult),
      factories: Math.round(factories * mult),
      ports: Math.round(ports * mult),
      mines: Math.round(mines * mult),
      diplomacy: Math.round(diplomacy * mult),
      total: Math.round(raw * mult),
    };
  }

  private calcGoldRate(n: Nation): number {
    return this.getIncomeBreakdown(n).total;
  }

  private repaintTile(idx: number) {
    const owner = this.owners[idx];
    const pOff = idx * 4;
    const x = idx % GRID_W;
    const y = (idx / GRID_W) | 0;

    if (!this.mapData.landMask[idx]) {
      const depth = Math.min(7, this.mapData.oceanDepth[idx]);
      const band = OCEAN_BANDS[depth] || OCEAN_BANDS[7];
      this.pixels[pOff] = band[0];
      this.pixels[pOff + 1] = band[1];
      this.pixels[pOff + 2] = band[2];
      this.pixels[pOff + 3] = 255;
      return;
    }

    const scorch = this.scorchMask[idx];

    if (owner === 0) {
      if (this.mode === 'medieval') {
        this.pixels[pOff] = Math.round(176 * (1 - scorch * 0.72));
        this.pixels[pOff + 1] = Math.round(162 * (1 - scorch * 0.7));
        this.pixels[pOff + 2] = Math.round(128 * (1 - scorch * 0.74));
      } else if (this.mode === 'sandbox') {
        this.pixels[pOff] = Math.round(168 * (1 - scorch * 0.72));
        this.pixels[pOff + 1] = Math.round(176 * (1 - scorch * 0.7));
        this.pixels[pOff + 2] = Math.round(162 * (1 - scorch * 0.74));
      } else {
        this.pixels[pOff] = Math.round(148 * (1 - scorch * 0.72));
        this.pixels[pOff + 1] = Math.round(160 * (1 - scorch * 0.7));
        this.pixels[pOff + 2] = Math.round(176 * (1 - scorch * 0.74));
      }
      this.pixels[pOff + 3] = 255;
      return;
    }

    const n = this.nations[owner - 1];
    const isBorder =
      (x > 0 && this.owners[idx - 1] !== owner) ||
      (x + 1 < GRID_W && this.owners[idx + 1] !== owner) ||
      (y > 0 && this.owners[idx - GRID_W] !== owner) ||
      (y + 1 < GRID_H && this.owners[idx + GRID_W] !== owner);

    const isForeignBorder =
      (x > 0 && this.mapData.landMask[idx - 1] && this.owners[idx - 1] !== owner) ||
      (x + 1 < GRID_W && this.mapData.landMask[idx + 1] && this.owners[idx + 1] !== owner) ||
      (y > 0 && this.mapData.landMask[idx - GRID_W] && this.owners[idx - GRID_W] !== owner) ||
      (y + 1 < GRID_H && this.mapData.landMask[idx + GRID_W] && this.owners[idx + GRID_W] !== owner);

    if (n.isPlayer && isBorder) {
      this.pixels[pOff] = isForeignBorder ? 255 : 252;
      this.pixels[pOff + 1] = isForeignBorder ? 222 : 232;
      this.pixels[pOff + 2] = isForeignBorder ? 72 : 110;
      this.pixels[pOff + 3] = 255;
      return;
    }

    if (isForeignBorder) {
      this.pixels[pOff] = Math.round(n.borderRgb[0] * (1 - scorch * 0.55));
      this.pixels[pOff + 1] = Math.round(n.borderRgb[1] * (1 - scorch * 0.55));
      this.pixels[pOff + 2] = Math.round(n.borderRgb[2] * (1 - scorch * 0.55));
      this.pixels[pOff + 3] = 255;
      return;
    }

    if (isBorder) {
      // Razor-clean bright coastal highlight edge
      this.pixels[pOff] = Math.min(255, n.rgb[0] + 44);
      this.pixels[pOff + 1] = Math.min(255, n.rgb[1] + 50);
      this.pixels[pOff + 2] = Math.min(255, n.rgb[2] + 38);
      this.pixels[pOff + 3] = 255;
      return;
    }

    // Crisp beveled relief + organic biome terrain shading (G1 + G4)
    const inland = Math.min(4, this.mapData.landDepth[idx]);
    const bevelLift = inland * 2.5 - 4;
    const biome = this.mapData.biomeMask ? this.mapData.biomeMask[idx] : 0;
    // Subtle micro-grain so flat polygons feel tactile like relief maps
    const grain = (((x * 374761393 + y * 668265263) ^ (x * y)) & 7) - 3;
    let r = n.rgb[0] + bevelLift + grain * 0.9;
    let g = n.rgb[1] + bevelLift + grain * 0.9;
    let b = n.rgb[2] + bevelLift + grain * 0.9;

    if (biome === 1) {
      // Warm desert sand undertone
      r = r * 0.84 + 228 * 0.16;
      g = g * 0.84 + 196 * 0.16;
      b = b * 0.84 + 132 * 0.16;
    } else if (biome === 2) {
      // Rich forest canopy depth
      r = r * 0.86 + 34 * 0.14;
      g = g * 0.84 + 112 * 0.16;
      b = b * 0.88 + 56 * 0.12;
    } else if (biome === 3) {
      // Highland alpine rock & snow-dusted ridges
      const ridge = ((x + y) & 1) === 0 ? 18 : 6;
      r = r * 0.72 + (195 + ridge) * 0.28;
      g = g * 0.72 + (198 + ridge) * 0.28;
      b = b * 0.72 + (206 + ridge) * 0.28;
    } else if (biome === 4) {
      // Tundra / frost cap
      r = r * 0.76 + 226 * 0.24;
      g = g * 0.76 + 236 * 0.24;
      b = b * 0.76 + 245 * 0.24;
    }

    if (this.mode === 'medieval') {
      r = r * 0.92 + 20 * 0.08;
      g = g * 0.9 + 12 * 0.06;
      b = b * 0.82;
    }

    if (scorch > 0.02) {
      r = r * (1 - scorch * 0.72) + 26 * scorch;
      g = g * (1 - scorch * 0.65) + (scorch > 0.35 ? 28 : 44) * scorch;
      b = b * (1 - scorch * 0.78) + 20 * scorch;
    }

    this.pixels[pOff] = Math.max(0, Math.min(255, Math.round(r)));
    this.pixels[pOff + 1] = Math.max(0, Math.min(255, Math.round(g)));
    this.pixels[pOff + 2] = Math.max(0, Math.min(255, Math.round(b)));
    this.pixels[pOff + 3] = 255;
  }

  public repaintFullMap() {
    for (let i = 0; i < GRID_W * GRID_H; i++) {
      this.repaintTile(i);
    }
    this.mapCtx.putImageData(this.imageData, 0, 0);
  }

  private markDirty(idx: number) {
    this.dirtyTiles.add(idx);
    const x = idx % GRID_W;
    const y = (idx / GRID_W) | 0;
    if (x > 0) this.dirtyTiles.add(idx - 1);
    if (x + 1 < GRID_W) this.dirtyTiles.add(idx + 1);
    if (y > 0) this.dirtyTiles.add(idx - GRID_W);
    if (y + 1 < GRID_H) this.dirtyTiles.add(idx + GRID_W);
  }

  private flushDirtyTiles() {
    if (this.dirtyTiles.size === 0) return;
    if (this.dirtyTiles.size > 4000) {
      this.repaintFullMap();
      this.dirtyTiles.clear();
      return;
    }
    for (const idx of this.dirtyTiles) {
      this.repaintTile(idx);
    }
    this.mapCtx.putImageData(this.imageData, 0, 0);
    this.dirtyTiles.clear();
  }

  public handleMapClick(gx: number, gy: number, isRightClick = false) {
    if (this.phase !== 'playing') return;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    if (ix < 0 || ix >= GRID_W || iy < 0 || iy >= GRID_H) return;

    const idx = iy * GRID_W + ix;
    const ownerId = this.owners[idx];
    const player = this.getNationById(this.playerId);
    if (!player || !player.alive) return;

    if (isRightClick) {
      if (ownerId > 0 && ownerId !== player.id) {
        this.selectedNationId = ownerId;
        this.emitHud(true);
      } else {
        this.activeTool = null;
        this.selectedNationId = 0;
        this.emitHud(true);
      }
      return;
    }

    if (this.activeTool) {
      this.tryUseToolAt(this.activeTool, ix, iy, idx, ownerId);
      return;
    }

    if (this.mode === 'sandbox' && this.sandboxBrush && (ownerId === 0 || ownerId === player.id)) {
      this.paintSandboxLand(ix, iy, 7);
      return;
    }

    if (ownerId === player.id) {
      // Clicking directly on an owned building upgrades it (Lv 1 -> Lv 2 -> Lv 3)!
      const b = this.buildings.find((item) => item.ownerId === player.id && Math.hypot(item.gx - ix, item.gy - iy) <= 2.4);
      if (b) {
        this.upgradeBuilding(b);
        return;
      }
      this.selectedNationId = 0;
      this.emitHud(true);
      return;
    }

    if (ownerId === 0) {
      this.selectedNationId = 0;
      this.emitHud(true);
      return;
    }

    const target = this.getNationById(ownerId);
    if (!target || !target.alive) return;

    if (player.allies.has(target.id)) {
      this.selectedNationId = target.id;
      sound.playError();
      this.showToast(UI_TEXT[this.lang].allyBlock, '#38bdf8');
      return;
    }

    this.selectedNationId = target.id;
    const ok = this.launchAttack(player.id, target.id, this.attackRatio, ix, iy);
    if (ok) {
      sound.playAttack();
    }
    this.emitHud(true);
  }

  public tryUseToolAt(tool: BuildingType, gx: number, gy: number, idx: number, ownerId: number) {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive) return;
    const def = BUILDING_DEFS.find((d) => d.id === tool)!;
    const cost = this.getBuildingCost(tool, p);
    const t = UI_TEXT[this.lang];

    const isProduced = PRODUCED_UNIT_SET.has(tool);
    if (!isProduced && p.gold < cost) {
      sound.playError();
      this.showToast(t.notEnoughGold, '#fb7185');
      return;
    }

    if (tool === 'missile' || tool === 'nuke') {
      if (ownerId === 0 || ownerId === p.id) {
        sound.playError();
        this.showToast(t.placeOnEnemy, '#fb7185');
        return;
      }
      p.gold -= cost;
      this.fireMissile(p.id, gx + 0.5, gy + 0.5, tool);
      if (!this.isApplyingRemote) this.onLocalAction?.({ kind: 'build', type: tool, gx, gy });
      this.activeTool = null;
      this.emitHud(true);
      return;
    }

    if (tool === 'tank') {
      if (ownerId === 0 || ownerId === p.id) {
        sound.playError();
        this.showToast(t.placeOnEnemy, '#84cc16');
        return;
      }
      if (this.stockpile.tank <= 0) {
        sound.playError();
        this.showToast(
          this.lang === 'uz' ? "Tank yo'q! Zavodda ishlab chiqaring." : 'No Tanks! Produce in Factory.',
          '#facc15',
          2.6
        );
        return;
      }
      this.stockpile.tank -= 1;
      this.spawnTank(p.id, ownerId, gx + 0.5, gy + 0.5);
      if (!this.isApplyingRemote) this.onLocalAction?.({ kind: 'build', type: tool, gx, gy });
      this.activeTool = null;
      sound.playTank();
      this.addReaction(p, 'attack', 0.9);
      this.emitHud(true);
      return;
    }

    if (tool === 'jet') {
      if (ownerId === 0 || ownerId === p.id) {
        sound.playError();
        this.showToast(t.placeOnEnemy, '#60a5fa');
        return;
      }
      if (this.stockpile.jet <= 0) {
        sound.playError();
        this.showToast(
          this.lang === 'uz' ? "Samolyot yo'q! Zavodda ishlab chiqaring." : 'No Jets! Produce in Factory.',
          '#facc15',
          2.6
        );
        return;
      }
      this.stockpile.jet -= 1;
      this.launchFighterJet(p.id, gx + 0.5, gy + 0.5);
      if (!this.isApplyingRemote) this.onLocalAction?.({ kind: 'build', type: tool, gx, gy });
      this.activeTool = null;
      sound.playJet();
      this.addReaction(p, 'attack', 0.85);
      this.emitHud(true);
      return;
    }

    if (tool === 'warship' || tool === 'submarine') {
      if (this.mapData.landMask[idx]) {
        sound.playError();
        this.showToast(t.placeOnWater, tool === 'submarine' ? '#22d3ee' : '#c084fc');
        return;
      }
      if (this.stockpile[tool] <= 0) {
        sound.playError();
        this.showToast(
          this.lang === 'uz'
            ? `${tool === 'submarine' ? 'Suv osti kemasi' : 'Kema'} yo'q! Zavod/Portda ishlab chiqaring.`
            : `No ${tool}! Build in Factory/Port.`,
          '#facc15',
          2.6
        );
        return;
      }
      this.stockpile[tool] -= 1;
      if (tool === 'submarine') {
        this.spawnSubmarine(p.id, gx + 0.5, gy + 0.5);
      } else {
        this.spawnWarship(p.id, gx + 0.5, gy + 0.5);
      }
      if (!this.isApplyingRemote) this.onLocalAction?.({ kind: 'build', type: tool, gx, gy });
      this.activeTool = null;
      sound.playSplash();
      this.emitHud(true);
      return;
    }

    if (tool === 'paratrooper') {
      if (ownerId === 0 || ownerId === p.id) {
        sound.playError();
        this.showToast(t.placeOnEnemy, '#f472b6');
        return;
      }
      if (this.stockpile.paratrooper <= 0) {
        sound.playError();
        this.showToast(
          this.lang === 'uz' ? "Desant yo'q! Zavodda ishlab chiqaring." : 'No Paratroopers! Produce in Factory.',
          '#facc15',
          2.6
        );
        return;
      }
      this.stockpile.paratrooper -= 1;
      this.launchParatrooper(p.id, gx + 0.5, gy + 0.5);
      this.activeTool = null;
      sound.playParachute();
      this.pushNews('para', p, this.nations[ownerId - 1]);
      this.emitHud(true);
      return;
    }

    if (tool === 'spy') {
      if (ownerId === 0 || ownerId === p.id) {
        sound.playError();
        this.showToast(t.placeOnEnemy, '#fbbf24');
        return;
      }
      p.gold -= cost;
      this.executeSpySabotage(p, this.nations[ownerId - 1], gx, gy);
      this.activeTool = null;
      this.emitHud(true);
      return;
    }

    if (tool === 'bridge') {
      if (this.mapData.landMask[idx]) {
        sound.playError();
        this.showToast(t.placeOnWater, '#d6d3d1');
        return;
      }
      p.gold -= cost;
      this.placeBridge(p.id, gx, gy);
      this.activeTool = null;
      sound.playBuild();
      this.emitHud(true);
      return;
    }

    if (tool === 'satellite') {
      p.gold -= cost;
      this.satelliteTimer = 35;
      sound.playSatellite();
      this.pushNews('sat', p);
      this.showToast(this.lang === 'uz' ? 'Sputnik razvedkasi faol (35s)!' : 'Satellite Recon active (35s)!', '#67e8f9', 3);
      this.activeTool = null;
      this.emitHud(true);
      return;
    }

    if (ownerId !== p.id) {
      sound.playError();
      this.showToast(t.placeOnOwn, '#fb923c');
      return;
    }
    if (def.needsCoast && !this.mapData.coastMask[idx]) {
      sound.playError();
      this.showToast(t.placeOnCoast, '#38bdf8');
      return;
    }

    const occupied = this.buildings.some((b) => Math.hypot(b.gx - gx, b.gy - gy) < 4.2);
    if (occupied) {
      const near = this.findNearbyOwnTile(p.id, gx, gy, def.needsCoast);
      if (!near) return;
      gx = near[0];
      gy = near[1];
    }

    p.gold -= cost;
    const bType = tool as 'city' | 'factory' | 'port' | 'fort' | 'sam';
    this.buildings.push({ id: this.nextId++, type: bType, ownerId: p.id, gx, gy, level: 1 });
    if (bType === 'city') p.cities++;
    else if (bType === 'factory') p.factories++;
    else if (bType === 'port') p.ports++;
    else if (bType === 'fort') p.forts++;
    else if (bType === 'sam') p.sams++;

    p.maxTroops = this.calcMaxTroops(p);
    if (!this.isApplyingRemote) this.onLocalAction?.({ kind: 'build', type: bType, gx, gy });
    sound.playBuild();
    this.floatingTexts.push({
      id: this.nextId++,
      x: gx + 0.5,
      y: gy - 1.5,
      vx: 0,
      vy: -8,
      text: `+${def.label[this.lang]}`,
      color: def.accent,
      scale: 0.9,
      angle: 0,
      life: 0,
      maxLife: 1.1,
    });
    this.activeTool = null;
    this.emitHud(true);
  }

  private findNearbyOwnTile(ownerId: number, cx: number, cy: number, coastOnly: boolean): [number, number] | null {
    for (let r = 2; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
          const idx = ny * GRID_W + nx;
          if (this.owners[idx] !== ownerId) continue;
          if (coastOnly && !this.mapData.coastMask[idx]) continue;
          if (!this.buildings.some((b) => Math.hypot(b.gx - nx, b.gy - ny) < 2.2)) {
            return [nx, ny];
          }
        }
      }
    }
    return null;
  }

  public requestAlly(targetId: number) {
    const p = this.getNationById(this.playerId);
    const t = this.getNationById(targetId);
    if (!p || !t || !p.alive || !t.alive || targetId === p.id) return;

    if (p.allies.has(targetId)) {
      p.allies.delete(targetId);
      t.allies.delete(p.id);
      this.pushNews('war', p, t);
      if (!this.isApplyingRemote) this.onLocalAction?.({ kind: 'ally', targetIso: t.iso });
      this.emitHud(true);
      return;
    }

    const inv = this.waves.find((w) => w.attackerId === targetId && w.defenderId === p.id && w.troops > p.troops * 0.5);
    if (inv) {
      sound.playError();
      this.addReaction(t, 'attack', 1);
      return;
    }

    const expiry = this.gameTime + 45;
    p.allies.set(targetId, expiry);
    t.allies.set(p.id, expiry);
    this.waves = this.waves.filter(
      (w) =>
        !(
          (w.attackerId === p.id && w.defenderId === targetId) ||
          (w.attackerId === targetId && w.defenderId === p.id)
        )
    );
    sound.playAlly();
    this.addReaction(t, 'ally', 1);
    this.pushNews('ally', p, t);
    if (!this.isApplyingRemote) this.onLocalAction?.({ kind: 'ally', targetIso: t.iso });
    // Immediately kick off a friendly trade caravan/ship if possible
    this.spawnTradeBetween(p, t);
    this.emitHud(true);
  }

  public getPlayerWarTarget(allyId?: number): Nation | undefined {
    const p = this.getNationById(this.playerId);
    if (!p) return undefined;
    if (this.lastWarTargetId > 0) {
      const n = this.getNationById(this.lastWarTargetId);
      if (n && n.alive && !p.allies.has(n.id) && n.id !== allyId && n.id !== p.id) return n;
    }
    for (const enemyId of p.atWarWith.keys()) {
      const n = this.getNationById(enemyId);
      if (n && n.alive && !p.allies.has(n.id) && n.id !== allyId) return n;
    }
    return undefined;
  }

  public sendAllyTroops(targetId: number) {
    const p = this.getNationById(this.playerId);
    const ally = this.getNationById(targetId);
    if (!p || !ally || !p.alive || !ally.alive || !p.allies.has(targetId)) return;
    const amount = Math.floor(p.troops * 0.15);
    if (amount < 200) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].needMoreTroops, '#fb7185');
      return;
    }
    p.troops -= amount;
    ally.troops = Math.min(ally.maxTroops, ally.troops + amount);
    sound.playAlly();
    this.addReaction(ally, 'aid', 1);
    this.floatingTexts.push({
      id: this.nextId++,
      x: ally.centroidX,
      y: ally.centroidY - 4,
      vx: 0,
      vy: -7,
      text: `+${formatShort(amount)}`,
      color: '#4ade80',
      scale: 0.95,
      angle: 0,
      life: 0,
      maxLife: 1.4,
    });
    if (!this.isApplyingRemote) {
      this.onLocalAction?.({ kind: 'aid', targetIso: ally.iso, aidKind: 'troops', amount });
    }
    this.showToast(UI_TEXT[this.lang].aidSentTroops, '#4ade80');
    this.emitHud(true);
  }

  public sendAllyGold(targetId: number) {
    const p = this.getNationById(this.playerId);
    const ally = this.getNationById(targetId);
    if (!p || !ally || !p.alive || !ally.alive || !p.allies.has(targetId)) return;
    const amount = 5000;
    if (p.gold < amount) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
      return;
    }
    p.gold -= amount;
    ally.gold += amount;
    sound.playAlly();
    this.addReaction(ally, 'aid', 1);
    this.floatingTexts.push({
      id: this.nextId++,
      x: ally.centroidX,
      y: ally.centroidY - 4,
      vx: 0,
      vy: -7,
      text: '+5K',
      color: '#facc15',
      scale: 0.95,
      angle: 0,
      life: 0,
      maxLife: 1.4,
    });
    if (!this.isApplyingRemote) {
      this.onLocalAction?.({ kind: 'aid', targetIso: ally.iso, aidKind: 'gold', amount });
    }
    this.showToast(UI_TEXT[this.lang].aidSentGold, '#facc15');
    this.emitHud(true);
  }

  public callAllyAttack(allyId: number) {
    const p = this.getNationById(this.playerId);
    const ally = this.getNationById(allyId);
    if (!p || !ally || !p.alive || !ally.alive || !p.allies.has(allyId)) return;
    const enemy = this.getPlayerWarTarget(allyId);
    if (!enemy) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].noWarTarget, '#fb923c');
      return;
    }
    ally.allies.delete(enemy.id);
    enemy.allies.delete(ally.id);
    const ok = this.launchAttack(ally.id, enemy.id, 0.25);
    if (ok) {
      sound.playAttack();
      this.addReaction(ally, 'joint', 1);
      this.pushNews('joint', ally, enemy);
      this.showToast(UI_TEXT[this.lang].jointAttackSent, '#4ade80');
      if (!this.isApplyingRemote) {
        this.onLocalAction?.({ kind: 'joint_attack', allyIso: ally.iso, targetIso: enemy.iso });
      }
    } else {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].needMoreTroops, '#fb7185');
    }
    this.emitHud(true);
  }

  public fireMissileFromPlayerAtNation(targetId: number) {
    const p = this.getNationById(this.playerId);
    const t = this.getNationById(targetId);
    if (!p || !t || !p.alive || !t.alive) return;
    const cost = this.getBuildingCost('missile', p);
    if (p.gold < cost) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
      return;
    }
    p.gold -= cost;
    this.fireMissile(p.id, t.centroidX, t.centroidY, 'missile');
    if (!this.isApplyingRemote) {
      this.onLocalAction?.({
        kind: 'build',
        type: 'missile',
        gx: Math.round(t.centroidX),
        gy: Math.round(t.centroidY),
      });
    }
    this.emitHud(true);
  }

  private spawnTank(ownerId: number, targetId: number, tx: number, ty: number) {
    const a = this.getNationById(ownerId);
    if (!a) return;
    // Find closest own border tile toward target
    let sx = a.centroidX;
    let sy = a.centroidY;
    let bestD = Infinity;
    for (let i = 0; i < GRID_W * GRID_H; i += 3) {
      if (this.owners[i] !== ownerId) continue;
      const x = i % GRID_W;
      const y = (i / GRID_W) | 0;
      const d = Math.hypot(x - tx, y - ty);
      if (d < bestD) {
        bestD = d;
        sx = x + 0.5;
        sy = y + 0.5;
      }
    }
    this.tanks.push({
      id: this.nextId++,
      ownerId,
      targetId,
      x: sx,
      y: sy,
      targetX: tx,
      targetY: ty,
      angle: Math.atan2(ty - sy, tx - sx),
      hp: 100,
      maxHp: 100,
      fireCooldown: 0.35,
      life: 0,
    });
  }

  private launchFighterJet(ownerId: number, tx: number, ty: number) {
    const a = this.getNationById(ownerId);
    if (!a) return;
    const dx = tx - a.centroidX;
    const dy = ty - a.centroidY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const startX = a.centroidX - ux * 10;
    const startY = a.centroidY - uy * 10;
    const endX = tx + ux * 28;
    const endY = ty + uy * 28;

    this.jets.push({
      id: this.nextId++,
      ownerId,
      startX,
      startY,
      endX,
      endY,
      targetX: tx,
      targetY: ty,
      x: startX,
      y: startY,
      angle: Math.atan2(uy, ux),
      progress: 0,
      speed: 0.58,
      bombsDropped: 0,
    });

    const victimId = this.owners[Math.floor(ty) * GRID_W + Math.floor(tx)];
    const victim = this.getNationById(victimId);
    if (victim) this.pushNews('airstrike', a, victim);
  }

  public launchAttack(
    attackerId: number,
    defenderId: number,
    ratio: number,
    hintX?: number,
    hintY?: number
  ): boolean {
    const a = this.getNationById(attackerId);
    const d = this.getNationById(defenderId);
    if (!a || !d || !a.alive || !d.alive || attackerId === defenderId) return false;
    if (a.allies.has(defenderId)) return false;

    const sendTroops = Math.floor(a.troops * ratio);
    if (sendTroops < 50) return false;

    const frontier = this.collectBorderFrontier(attackerId, defenderId);
    if (frontier.length === 0) {
      return this.tryLaunchNavalLanding(a, d, sendTroops, hintX, hintY);
    }

    a.troops -= sendTroops;
    a.mood = 'angry';
    a.moodTimer = 2.6;
    d.mood = 'panic';
    d.moodTimer = 2.2;

    if (a.isPlayer || Math.random() < 0.25) this.addReaction(a, 'attack', a.isPlayer ? 0.65 : 0.3);
    if (d.isPlayer || Math.random() < 0.28) this.addReaction(d, 'panic', 0.45);

    const isNewWar = !a.atWarWith.has(defenderId) && !d.atWarWith.has(attackerId);
    a.atWarWith.set(defenderId, this.gameTime + 25);
    d.atWarWith.set(attackerId, this.gameTime + 25);
    if (a.isPlayer) {
      this.lastWarTargetId = defenderId;
      sound.playChargeHorn();
      if (!this.isApplyingRemote) {
        this.onLocalAction?.({ kind: 'attack', targetIso: d.iso, ratio, gx: hintX, gy: hintY });
      }
    }
    if (isNewWar && (a.isPlayer || d.isPlayer || Math.random() < 0.28)) {
      this.pushNews('war', a, d);
    }

    const existing = this.waves.find((w) => w.attackerId === attackerId && w.defenderId === defenderId);
    if (existing) {
      existing.troops += sendTroops;
      for (const f of frontier) {
        if (!existing.inFrontier[f]) {
          existing.inFrontier[f] = 1;
          existing.frontier.push(f);
        }
      }
      return true;
    }

    const inFrontier = new Uint8Array(GRID_W * GRID_H);
    let sx = 0;
    let sy = 0;
    for (const f of frontier) {
      inFrontier[f] = 1;
      sx += f % GRID_W;
      sy += (f / GRID_W) | 0;
    }
    const fx = sx / frontier.length + 0.5;
    const fy = sy / frontier.length + 0.5;

    this.waves.push({
      id: this.nextId++,
      attackerId,
      defenderId,
      troops: sendTroops,
      frontier,
      inFrontier,
      lastFxTime: this.gameTime,
      lostAccum: 0,
      frontX: fx,
      frontY: fy,
    });

    if (a.isPlayer || d.isPlayer || sendTroops > 20000) {
      this.spawnBattleNumber(
        fx,
        fy,
        `${formatShort(sendTroops)}`,
        a.isPlayer ? '#4ade80' : '#ff4d6d',
        a.iso,
        a.isPlayer || d.isPlayer ? 1.12 : 0.9
      );
    }
    return true;
  }

  private collectBorderFrontier(attackerId: number, defenderId: number): number[] {
    const out: number[] = [];
    for (let y = 0; y < GRID_H; y++) {
      const off = y * GRID_W;
      for (let x = 0; x < GRID_W; x++) {
        const idx = off + x;
        if (this.owners[idx] !== defenderId) continue;
        if (
          (x > 0 && this.owners[idx - 1] === attackerId) ||
          (x + 1 < GRID_W && this.owners[idx + 1] === attackerId) ||
          (y > 0 && this.owners[idx - GRID_W] === attackerId) ||
          (y + 1 < GRID_H && this.owners[idx + GRID_W] === attackerId)
        ) {
          out.push(idx);
        }
      }
    }
    return out;
  }

  private tryLaunchNavalLanding(
    a: Nation,
    d: Nation,
    troops: number,
    hintX?: number,
    hintY?: number
  ): boolean {
    if (a.coastalCount === 0 || d.coastalCount === 0) return false;
    const activeBoats = this.boats.filter((b) => b.ownerId === a.id && b.kind === 'transport').length;
    if (activeBoats >= (a.isPlayer ? 5 : 2)) return false;

    const txTarget = hintX ?? d.centroidX;
    const tyTarget = hintY ?? d.centroidY;
    let bestAx = -1;
    let bestAy = -1;
    let bestDx = -1;
    let bestDy = -1;
    let bestDist = Infinity;

    const aCoast: Array<[number, number]> = [];
    const dCoast: Array<[number, number]> = [];
    for (let i = 0; i < GRID_W * GRID_H; i += 2) {
      if (!this.mapData.coastMask[i]) continue;
      const o = this.owners[i];
      if (o === a.id) aCoast.push([i % GRID_W, (i / GRID_W) | 0]);
      else if (o === d.id) dCoast.push([i % GRID_W, (i / GRID_W) | 0]);
    }
    if (aCoast.length === 0 || dCoast.length === 0) return false;

    for (let i = 0; i < aCoast.length; i += Math.max(1, (aCoast.length / 22) | 0)) {
      const [ax, ay] = aCoast[i];
      for (let j = 0; j < dCoast.length; j += Math.max(1, (dCoast.length / 22) | 0)) {
        const [dx, dy] = dCoast[j];
        const dist = Math.hypot(dx - ax, dy - ay) + Math.hypot(dx - txTarget, dy - tyTarget) * 0.25;
        if (dist < bestDist) {
          bestDist = dist;
          bestAx = ax;
          bestAy = ay;
          bestDx = dx;
          bestDy = dy;
        }
      }
    }
    if (bestAx < 0 || bestDist > 180) return false;

    a.troops -= troops;
    a.mood = 'angry';
    a.moodTimer = 2.5;
    this.boats.push({
      id: this.nextId++,
      ownerId: a.id,
      targetId: d.id,
      kind: 'transport',
      x: bestAx + 0.5,
      y: bestAy + 0.5,
      vx: 0,
      vy: 0,
      targetX: bestDx + 0.5,
      targetY: bestDy + 0.5,
      troops,
      hp: 100,
      maxHp: 100,
      fireCooldown: 0,
    });
    if (a.isPlayer) this.pushNews('war', a, d);
    return true;
  }

  private spawnWarship(ownerId: number, x: number, y: number) {
    this.boats.push({
      id: this.nextId++,
      ownerId,
      targetId: 0,
      kind: 'warship',
      x,
      y,
      vx: 0,
      vy: 0,
      targetX: x,
      targetY: y,
      troops: 0,
      hp: 260,
      maxHp: 260,
      fireCooldown: 0.4,
    });
  }

  private spawnSubmarine(ownerId: number, x: number, y: number) {
    this.boats.push({
      id: this.nextId++,
      ownerId,
      targetId: 0,
      kind: 'submarine',
      x,
      y,
      vx: 0,
      vy: 0,
      targetX: x,
      targetY: y,
      troops: 0,
      hp: 190,
      maxHp: 190,
      fireCooldown: 0.3,
      stealthTimer: 2.5,
    });
  }

  public fireMissile(ownerId: number, targetX: number, targetY: number, kind: 'missile' | 'nuke' = 'missile') {
    const a = this.getNationById(ownerId);
    if (!a) return;
    if (a.isPlayer) this.missilesFired++;
    const tx = Math.floor(targetX);
    const ty = Math.floor(targetY);
    const targetOwner = tx >= 0 && tx < GRID_W && ty >= 0 && ty < GRID_H ? this.owners[ty * GRID_W + tx] : 0;
    const def = this.getNationById(targetOwner);

    const interceptingSam =
      kind === 'missile' &&
      this.buildings.find(
        (b) =>
          b.type === 'sam' &&
          b.ownerId === targetOwner &&
          b.ownerId !== ownerId &&
          Math.hypot(b.gx - targetX, b.gy - targetY) < 28
      );

    const pan = this.calcPan(targetX);
    sound.playMissile(pan);
    this.missiles.push({
      id: this.nextId++,
      ownerId,
      kind,
      startX: a.centroidX,
      startY: a.centroidY,
      targetX,
      targetY,
      progress: 0,
      speed: kind === 'nuke' ? 0.46 : 0.74,
      intercepted: Boolean(interceptingSam),
      interceptProgress: 0.68,
    });

    if (def) {
      this.pushNews(kind === 'nuke' ? 'nuke' : 'missile', a, def);
      if (kind === 'nuke') this.addReaction(def, 'nuke', 1);
    }
  }

  private spawnBattleNumber(
    x: number,
    y: number,
    text: string,
    color: string,
    flagIso?: string,
    scale = 1
  ) {
    if (this.floatingTexts.length > 34) this.floatingTexts.shift();
    const angle = (Math.random() > 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.24);
    this.floatingTexts.push({
      id: this.nextId++,
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 3,
      vx: (Math.random() - 0.5) * 3.5,
      vy: -7 - Math.random() * 3,
      text,
      color,
      scale,
      angle,
      life: 0,
      maxLife: 1.3,
      flagIso,
    });
  }

  private pushNews(kind: NewsItem['kind'], actor: Nation, target?: Nation) {
    this.news.unshift({
      id: this.nextId++,
      kind,
      actorName: actor.isPlayer ? this.playerName : this.displayName(actor),
      actorColor: actor.isPlayer ? '#facc15' : actor.color,
      targetName: target ? this.displayName(target) : undefined,
      targetColor: target?.color,
      createdAt: performance.now(),
    });
    // Keep chat ultra-short & clean (max 3 compact lines!)
    if (this.news.length > 3) this.news.length = 3;
  }

  public displayName(n: Nation): string {
    return this.lang === 'uz' ? n.nameUz : n.name;
  }

  private transferTile(idx: number, newOwnerId: number, oldOwnerId: number) {
    this.owners[idx] = newOwnerId;
    this.markDirty(idx);
    const x = idx % GRID_W;
    const y = (idx / GRID_W) | 0;
    const isCoast = this.mapData.coastMask[idx] === 1;

    if (oldOwnerId > 0) {
      const oldN = this.nations[oldOwnerId - 1];
      oldN.tiles = Math.max(0, oldN.tiles - 1);
      oldN.sumX -= x;
      oldN.sumY -= y;
      if (isCoast) oldN.coastalCount = Math.max(0, oldN.coastalCount - 1);
      if (oldN.tiles > 0) {
        oldN.centroidX = oldN.sumX / oldN.tiles + 0.5;
        oldN.centroidY = oldN.sumY / oldN.tiles + 0.5;
      }
      // Track temporary diagonal occupation stripes on newly captured tiles
      if (newOwnerId > 0) {
        this.occupiedTiles.set(idx, newOwnerId);
      }
      // Capital Star Capture check! Half of victim troops surrender!
      if (
        oldN.capitalAlive &&
        oldN.capitalX !== undefined &&
        oldN.capitalY !== undefined &&
        Math.hypot(x - oldN.capitalX, y - oldN.capitalY) < 2.2 &&
        newOwnerId > 0
      ) {
        oldN.capitalAlive = false;
        const capLoot = Math.round(Math.min(oldN.gold * 0.5, 18000) + 6000);
        const capSurrender = Math.round(oldN.troops * 0.48);
        oldN.troops = Math.max(0, oldN.troops - capSurrender);
        const winner = this.nations[newOwnerId - 1];
        winner.gold += capLoot;
        winner.troops = Math.min(winner.maxTroops, winner.troops + Math.round(capSurrender * 0.35));
        this.pushNews('capital', winner, oldN);
        this.floatingTexts.push({
          id: this.nextId++,
          x: x + 0.5,
          y: y - 4,
          vx: 0,
          vy: -8,
          text: `★ ${oldN.capitalName || ''}!`,
          color: '#facc15',
          scale: 1.15,
          angle: 0,
          life: 0,
          maxLife: 2.2,
        });
        sound.playExplosion();
        this.screenShake = Math.max(this.screenShake, 7);
        // G2: Capital Siege triggers brief partisan rebellion if victim still holds land!
        if (oldN.tiles > 12) {
          oldN.troops = Math.min(oldN.maxTroops, oldN.troops + Math.round(oldN.maxTroops * 0.14));
          this.floatingTexts.push({
            id: this.nextId++,
            x: oldN.centroidX,
            y: oldN.centroidY - 3,
            vx: 0,
            vy: -7,
            text: this.lang === 'uz' ? '🔥 Partizanlar!' : '🔥 Partisans!',
            color: '#fb923c',
            scale: 1.1,
            angle: 0,
            life: 0,
            maxLife: 2.4,
          });
          if (oldN.isPlayer || winner.isPlayer) {
            this.showToast(
              this.lang === 'uz'
                ? `🔥 ${this.displayName(oldN)} poytaxti quladi — partizanlar qo'zg'oldi!`
                : `🔥 ${this.displayName(oldN)} capital fell — partisans rose up!`,
              '#fb923c',
              2.6
            );
          }
        }
      }
      for (const b of this.buildings) {
        if (b.gx === x && b.gy === y && b.ownerId === oldOwnerId) {
          b.ownerId = newOwnerId;
          if (b.type === 'city') {
            oldN.cities = Math.max(0, oldN.cities - 1);
            if (newOwnerId > 0) this.nations[newOwnerId - 1].cities++;
          } else if (b.type === 'factory') {
            oldN.factories = Math.max(0, oldN.factories - 1);
            if (newOwnerId > 0) this.nations[newOwnerId - 1].factories++;
          } else if (b.type === 'port') {
            oldN.ports = Math.max(0, oldN.ports - 1);
            if (newOwnerId > 0) this.nations[newOwnerId - 1].ports++;
          } else if (b.type === 'fort') {
            oldN.forts = Math.max(0, oldN.forts - 1);
            if (newOwnerId > 0) this.nations[newOwnerId - 1].forts++;
          } else if (b.type === 'sam') {
            oldN.sams = Math.max(0, oldN.sams - 1);
            if (newOwnerId > 0) this.nations[newOwnerId - 1].sams++;
          }
        }
      }
    }

    if (newOwnerId > 0) {
      const newN = this.nations[newOwnerId - 1];
      newN.tiles++;
      newN.sumX += x;
      newN.sumY += y;
      if (isCoast) newN.coastalCount++;
      newN.centroidX = newN.sumX / newN.tiles + 0.5;
      newN.centroidY = newN.sumY / newN.tiles + 0.5;
    }
  }

  private eliminateNation(victim: Nation, winner: Nation) {
    if (!victim.alive) return;
    victim.alive = false;
    victim.troops = 0;
    const loot = Math.round(victim.gold * 0.35 + 4800);
    victim.gold = 0;
    winner.gold += loot;
    winner.conqueredCount++;
    winner.mood = 'happy';
    winner.moodTimer = 3.2;

    this.pushNews('takeover', winner, victim);
    this.addReaction(winner, 'win', 1);
    this.explosions.push({
      id: this.nextId++,
      x: victim.centroidX,
      y: victim.centroidY,
      radius: 2,
      maxRadius: 11,
      life: 0,
      maxLife: 1.8,
      kind: 'skull',
      color: '#ffffff',
    });

    if (winner.isPlayer) {
      sound.playTakeover();
      this.spawnConfetti(victim.centroidX, victim.centroidY, 28);
      this.floatingTexts.push({
        id: this.nextId++,
        x: victim.centroidX,
        y: victim.centroidY - 2,
        vx: 0,
        vy: -5,
        text: `+${formatShort(loot)}g`,
        color: '#facc15',
        scale: 1.1,
        angle: 0,
        life: 0,
        maxLife: 1.65,
      });
      // Trigger dramatic President / Leader Capture Modal!
      if (!this.capturedLeader && !victim.isRebel) {
        const leader = getLeaderForNation(victim.iso, this.displayName(victim));
        this.capturedLeader = {
          victimId: victim.id,
          victimIso: victim.iso,
          victimName: this.displayName(victim),
          leaderName: leader.name,
          leaderTitle: leader.title[this.lang],
          portrait: leader.portrait,
          color: victim.color,
          recruitTroops: Math.round(14000 + Math.min(28000, winner.maxTroops * 0.14)),
          executeGold: Math.round(16000 + Math.min(35000, loot * 1.4)),
        };
      }
    }

    this.waves = this.waves.filter((w) => w.attackerId !== victim.id && w.defenderId !== victim.id);

    if (victim.isPlayer && this.phase === 'playing') {
      this.phase = 'defeat';
      const xpGain = Math.max(40, Math.round(this.peakPlayerPct * 6 + victim.conqueredCount * 0.4));
      const reward = calcMatchFeruzaReward({
        victory: false,
        rank: this.getNationRank(victim.id),
        conquered: victim.conqueredCount,
        worldPct: this.peakPlayerPct,
        unitsBuilt: this.unitsBuilt,
        difficulty: this.difficulty,
      });
      this.lastFeruzaEarned = reward.total;
      this.lastFeruzaBreakdown = reward.breakdown;
      savePrefs({
        matches: this.getPrefsNum('matches') + 1,
        xp: this.getPrefsNum('xp') + xpGain,
        feruza: this.getPrefsNum('feruza') + reward.total,
        bestWorldPct: Math.max(this.getPrefsNum('bestWorldPct'), this.peakPlayerPct),
        totalConquered: this.getPrefsNum('totalConquered') + victim.conqueredCount,
      });
      this.emitHud(true);
    }
  }

  private getNationRank(id: number): number {
    const sorted = this.nations.filter((n) => n.alive).sort((a, b) => b.tiles - a.tiles);
    const idx = sorted.findIndex((n) => n.id === id);
    return idx >= 0 ? idx + 1 : sorted.length + 1;
  }

  private getChokepointOwnerId(gx: number, gy: number): number {
    // Check a small radius around the canal so bordering land owners claim control
    const counts = new Map<number, number>();
    for (let dy = -6; dy <= 6; dy++) {
      for (let dx = -6; dx <= 6; dx++) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
        const o = this.owners[ny * GRID_W + nx];
        if (o > 0) counts.set(o, (counts.get(o) || 0) + 1);
      }
    }
    let bestId = 0;
    let bestCount = 0;
    for (const [id, c] of counts.entries()) {
      if (c > bestCount) {
        bestCount = c;
        bestId = id;
      }
    }
    return bestId;
  }

  public sendTreaty(targetId: number, treatyKind: 'peace' | 'pact' | 'break_pact' | 'war') {
    const p = this.getNationById(this.playerId);
    const target = this.getNationById(targetId);
    if (!p || !target || !p.alive || !target.alive || p.id === target.id) return;
    this.applyTreatyBetween(p, target, treatyKind, true);
    if (this.onLocalAction && !this.isApplyingRemote) {
      this.onLocalAction({ kind: 'treaty', targetIso: target.iso, treatyKind });
    }
    this.emitHud(true);
  }

  private applyTreatyBetween(
    actor: Nation,
    target: Nation,
    treatyKind: 'peace' | 'pact' | 'break_pact' | 'war',
    isLocal: boolean
  ) {
    if (treatyKind === 'peace') {
      const until = this.gameTime + 300; // 5 minutes peace treaty
      actor.allies.set(target.id, Math.max(actor.allies.get(target.id) || 0, until));
      target.allies.set(actor.id, Math.max(target.allies.get(actor.id) || 0, until));
      actor.atWarWith.delete(target.id);
      target.atWarWith.delete(actor.id);
      this.showToast(
        this.lang === 'uz'
          ? `🕊 ${this.displayName(actor)} ↔ ${this.displayName(target)}: 5 daq tinchlik!`
          : `🕊 Peace treaty: ${this.displayName(actor)} ↔ ${this.displayName(target)} (5m)`,
        '#34d399',
        3.4
      );
      this.pushNews('ally', actor, target);
    } else if (treatyKind === 'pact') {
      const until = this.gameTime + 360;
      actor.allies.set(target.id, until);
      target.allies.set(actor.id, until);
      if (!actor.tradePactWith) actor.tradePactWith = new Map();
      if (!target.tradePactWith) target.tradePactWith = new Map();
      actor.tradePactWith.set(target.id, until);
      target.tradePactWith.set(actor.id, until);
      actor.atWarWith.delete(target.id);
      target.atWarWith.delete(actor.id);
      sound.playBuild();
      this.showToast(
        this.lang === 'uz'
          ? `🤝 Mudofaa pakti va savdo: ${this.displayName(actor)} & ${this.displayName(target)} (+90/s)`
          : `🤝 Defense & trade pact: ${this.displayName(actor)} & ${this.displayName(target)} (+90/s)`,
        '#38bdf8',
        3.4
      );
      this.pushNews('ally', actor, target);
    } else if (treatyKind === 'break_pact' || treatyKind === 'war') {
      const wasAlly = actor.allies.has(target.id) || Boolean(actor.tradePactWith?.has(target.id));
      actor.allies.delete(target.id);
      target.allies.delete(actor.id);
      actor.tradePactWith?.delete(target.id);
      target.tradePactWith?.delete(actor.id);
      const warUntil = this.gameTime + 300;
      actor.atWarWith.set(target.id, warUntil);
      target.atWarWith.set(actor.id, warUntil);
      if (wasAlly) {
        sound.playDrum();
        this.showToast(
          this.lang === 'uz'
            ? `⚠️ XIYONAT! ${this.displayName(actor)} ittifoqni buzdi → ${this.displayName(target)}!`
            : `⚠️ BETRAYAL! ${this.displayName(actor)} broke pact with ${this.displayName(target)}!`,
          '#f43f5e',
          4.2
        );
      } else if (isLocal) {
        sound.playDrum();
        this.showToast(
          this.lang === 'uz'
            ? `⚔️ URUSH E’LON QILINDI: ${this.displayName(target)}!`
            : `⚔️ WAR DECLARED ON ${this.displayName(target)}!`,
          '#fb7185',
          3.2
        );
      }
      this.pushNews('war', actor, target);
    }
  }

  public sendResourceAid(targetId: number, resKind: 'gold' | 'oil' | 'iron', amount: number) {
    const p = this.getNationById(this.playerId);
    const target = this.getNationById(targetId);
    if (!p || !target || !p.alive || !target.alive || p.id === target.id || amount <= 0) return;
    if (resKind === 'gold') {
      if (p.gold < amount) {
        sound.playError();
        this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
        return;
      }
      p.gold -= amount;
      target.gold += amount;
    } else if (resKind === 'oil') {
      if (this.oil < amount) {
        sound.playError();
        this.showToast(this.lang === 'uz' ? 'Neft yetarli emas!' : 'Not enough oil!', '#fb7185');
        return;
      }
      this.oil -= amount;
    } else {
      if (this.iron < amount) {
        sound.playError();
        this.showToast(this.lang === 'uz' ? 'Temir yetarli emas!' : 'Not enough iron!', '#fb7185');
        return;
      }
      this.iron -= amount;
    }
    this.addReaction(target, 'aid', 1);
    sound.playBuild();
    this.showToast(
      this.lang === 'uz'
        ? `🎁 ${this.displayName(target)} ga +${resKind === 'gold' ? formatShort(amount) : amount} ${resKind === 'gold' ? 'oltin' : resKind === 'oil' ? 'neft' : 'temir'} yuborildi!`
        : `🎁 Sent +${resKind === 'gold' ? formatShort(amount) : amount} ${resKind} to ${this.displayName(target)}!`,
      '#34d399',
      2.8
    );
    if (this.onLocalAction && !this.isApplyingRemote) {
      this.onLocalAction({ kind: 'resource_aid', targetIso: target.iso, resKind, amount });
    }
    this.emitHud(true);
  }

  private getPrefsNum(key: 'matches' | 'bestWorldPct' | 'totalConquered' | 'wins' | 'xp' | 'feruza'): number {
    try {
      const raw = localStorage.getItem('worldball_conquest_prefs_v1');
      if (!raw) return 0;
      const p = JSON.parse(raw);
      return Number(p[key] || 0);
    } catch {
      return 0;
    }
  }

  private triggerAiSkirmishBurst(count: number) {
    const alive = this.nations.filter((n) => n.alive && !n.isPlayer && n.tiles > 8);
    let started = 0;
    for (let tries = 0; tries < count * 6 && started < count; tries++) {
      const a = alive[(Math.random() * alive.length) | 0];
      if (!a) break;
      const neighborId = this.findWeakestNeighbor(a);
      if (neighborId > 0) {
        if (this.launchAttack(a.id, neighborId, 0.25)) started++;
      }
    }
  }

  private findWeakestNeighbor(n: Nation): number {
    const seen = new Set<number>();
    const stride = n.tiles > 300 ? 11 : n.tiles > 100 ? 5 : 2;
    let cursor = (Math.random() * 17) | 0;
    for (let y = 0; y < GRID_H; y++) {
      const off = y * GRID_W;
      for (let x = 0; x < GRID_W; x++) {
        if (++cursor % stride !== 0) continue;
        const idx = off + x;
        if (this.owners[idx] !== n.id) continue;
        const adj = [
          x > 0 ? this.owners[idx - 1] : 0,
          x + 1 < GRID_W ? this.owners[idx + 1] : 0,
          y > 0 ? this.owners[idx - GRID_W] : 0,
          y + 1 < GRID_H ? this.owners[idx + GRID_W] : 0,
        ];
        for (const nb of adj) {
          if (nb > 0 && nb !== n.id && !n.allies.has(nb)) seen.add(nb);
        }
      }
    }

    let bestId = 0;
    let bestScore = Infinity;
    for (const id of seen) {
      const target = this.nations[id - 1];
      if (!target.alive) continue;
      let score = target.troops / Math.max(1, n.troops) + Math.random() * 0.45;
      if (target.isPlayer && this.gameTime < 22) score += 2.2;
      if (target.isPlayer && this.difficulty === 'easy') score += 0.9;
      if (score < bestScore) {
        bestScore = score;
        bestId = id;
      }
    }
    return bestId;
  }

  public update(dtReal: number) {
    const lerp = Math.min(1, dtReal * 8);
    this.camera.cx += (this.targetCamera.cx - this.camera.cx) * lerp;
    this.camera.cy += (this.targetCamera.cy - this.camera.cy) * lerp;
    this.camera.zoom += (this.targetCamera.zoom - this.camera.zoom) * lerp;

    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dtReal * 18);
    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - dtReal * 1.9);

    if (this.phase === 'title') {
      const t = performance.now() * 0.00018;
      this.targetCamera.cx =
        (this.mapId === 'world' ? GRID_W * 0.56 : GRID_W / 2) + Math.sin(t) * (this.mapId === 'world' ? 16 : 6);
      this.targetCamera.cy =
        (this.mapId === 'world' ? GRID_H * 0.43 : GRID_H / 2) + Math.cos(t * 0.7) * 4;
      this.targetCamera.zoom = this.mapId === 'world' ? 1.12 : 1.02;
      return;
    }

    if ((this.phase !== 'playing' && this.phase !== 'spectating') || this.planningMode) return;

    const dt = Math.min(dtReal, 0.05) * this.speed;
    this.gameTime += dt;
    this.simAccum += dt;

    if (this.satelliteTimer > 0) this.satelliteTimer = Math.max(0, this.satelliteTimer - dt);
    this.updateBlockades();
    if (this.autoGeneralOn) {
      this.autoAiTimer -= dt;
      if (this.autoAiTimer <= 0) {
        this.autoAiTimer = 4.2;
        this.runAutoGeneralAi();
      }
    }

    this.updateMissiles(dt);
    this.updateJets(dt);
    this.updateTanks(dt);
    this.updateBoats(dt);
    this.updateTradeConvoys(dt);
    this.updateMarchingArmies(dt);
    this.updateParatroopers(dt);
    this.updateTrains(dt);
    this.updateShellTracers(dt);
    this.updateEffects(dt);

    while (this.simAccum >= 0.1) {
      this.simAccum -= 0.1;
      this.simTick(0.1);
    }

    this.flushDirtyTiles();

    const now = performance.now();
    if (now - this.lastHudEmit > 150) {
      this.emitHud(false);
    }
  }

  private simTick(dt: number) {
    let aliveCount = 0;
    const player = this.getNationById(this.playerId);

    for (const n of this.nations) {
      if (!n.alive) continue;
      if (n.tiles <= 0) {
        n.alive = false;
        continue;
      }
      aliveCount++;
      n.maxTroops = this.calcMaxTroops(n);
      n.troopRate = this.calcTroopRate(n);
      n.goldRate = this.calcGoldRate(n);
      n.troops = Math.min(n.maxTroops, n.troops + n.troopRate * dt);
      n.gold += n.goldRate * dt;
      n.troopsOnFronts = 0;

      if (n.shieldTimer > 0) n.shieldTimer = Math.max(0, n.shieldTimer - dt);
      if (n.moodTimer > 0) {
        n.moodTimer -= dt;
        if (n.moodTimer <= 0) n.mood = n.isPlayer ? 'happy' : 'neutral';
      }

      for (const [otherId, exp] of n.allies) {
        if (this.gameTime >= exp) n.allies.delete(otherId);
      }
      for (const [otherId, exp] of n.atWarWith) {
        if (this.gameTime >= exp) n.atWarWith.delete(otherId);
      }

      if (!this.humanIds.has(n.id)) {
        n.lastAiTick -= dt;
        if (n.lastAiTick <= 0) {
          n.lastAiTick = 2.6 + Math.random() * 2.6;
          this.runAiDecision(n);
        }
      }
    }

    // Radiation fallout zone ticks
    this.radiationZones = this.radiationZones.filter((rz) => {
      rz.life += dt;
      if (Math.random() < 0.35) {
        const cx = Math.floor(rz.x);
        const cy = Math.floor(rz.y);
        const r = Math.floor(rz.radius);
        const hitOwners = new Set<number>();
        for (let dy = -r; dy <= r; dy += 2) {
          for (let dx = -r; dx <= r; dx += 2) {
            if (dx * dx + dy * dy > r * r) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
            const o = this.owners[ny * GRID_W + nx];
            if (o > 0) hitOwners.add(o);
          }
        }
        for (const oid of hitOwners) {
          const vn = this.nations[oid - 1];
          if (vn.alive) vn.troops = Math.max(0, vn.troops - Math.min(vn.troops, 420));
        }
      }
      return rz.life < rz.maxLife;
    });

    this.updateWaves(dt);

    // Clear occupation stripes gradually after battle calms down
    if (this.occupiedTiles.size > 0 && Math.random() < 0.25) {
      let removed = 0;
      for (const k of this.occupiedTiles.keys()) {
        this.occupiedTiles.delete(k);
        removed++;
        if (removed >= 12) break;
      }
    }

    // Strategic Oil & Iron income + Factory Production Queue tick for player
    if (player && player.alive) {
      const mines = this.getOwnedMines(player.id);
      this.oilRate = Math.round(3 + mines.oil * 6 + player.ports * 2 + player.tiles * 0.004);
      this.ironRate = Math.round(3 + mines.iron * 7 + player.factories * 3 + player.tiles * 0.004);
      this.oil = Math.min(9999, this.oil + this.oilRate * dt);
      this.iron = Math.min(9999, this.iron + this.ironRate * dt);

      if (this.factoryQueue.length === 0 && this.factoryAutoFocus !== 'off') {
        this.queueUnitProduction(this.factoryAutoFocus, true);
      }
      if (this.factoryQueue.length > 0) {
        const job = this.factoryQueue[0];
        job.progress += dt;
        if (job.progress >= job.duration) {
          this.factoryQueue.shift();
          this.stockpile[job.unit] = (this.stockpile[job.unit] || 0) + 1;
          this.unitsBuilt += 1;
          const r = getProductionRecipe(job.unit);
          sound.playFactoryReady();
          this.showToast(
            this.lang === 'uz'
              ? `${r.emoji} ${r.label.uz} tayyor! (Omborda: ${this.stockpile[job.unit]})`
              : `${r.emoji} ${r.label.en} ready! (Stock: ${this.stockpile[job.unit]})`,
            r.accent,
            2.4
          );
          this.emitHud(true);
        }
      }
      // Adaptive soundtrack mood follows current battle intensity
      const activePlayerWar = this.waves.some(
        (w) => w.attackerId === player.id || w.defenderId === player.id
      );
      sound.setMusicMood(
        this.mode === 'medieval' ? 'medieval' : activePlayerWar ? 'war' : 'peace'
      );
    }

    // Periodic Replay timelapse snapshot every 3.5 seconds
    this.replayTimer += dt;
    if (this.replayTimer >= 3.5) {
      this.replayTimer = 0;
      this.recordReplayFrame();
    }

    // #6 Partisan & Rebellion uprisings in overextended empires
    this.rebelTimer -= dt;
    if (this.rebelTimer <= 0) {
      this.rebelTimer = 22 + Math.random() * 14;
      if (this.mode !== 'sandbox' && this.nations.length < 180) {
        const big = this.nations.find(
          (n) => n.alive && n.tiles > 900 && n.conqueredCount >= 2 && n.troops < n.maxTroops * 0.62
        );
        if (big && Math.random() < 0.65) {
          this.triggerRebellion(big);
          this.showToast(
            this.lang === 'uz'
              ? `🔥 Partizan qo‘zg‘oloni! ${this.displayName(big)} hududida isyon!`
              : `🔥 Partisan uprising inside ${this.displayName(big)}!`,
            '#fb923c',
            3.5
          );
        }
      }
    }

    // Historic Empire Rise banner check for player
    if (player && player.alive && !player.empireFormed) {
      const pct = (player.tiles / Math.max(1, this.mapData.totalLandTiles)) * 100;
      const threshold = this.mode === 'medieval' ? 6.5 : 14;
      if (pct >= threshold && player.tiles > 120) {
        player.empireFormed = true;
        this.empireRise = buildEmpireRiseEvent(player.iso, this.displayName(player), this.lang);
        this.pushNews('empire', player);
        sound.playVictory();
        this.spawnConfetti(player.centroidX, player.centroidY, 45);
        this.emitHud(true);
      }
    }

    if (player && player.alive && this.mode !== 'sandbox') {
      const pct = (player.tiles / Math.max(1, this.mapData.totalLandTiles)) * 100;
      if (pct > this.peakPlayerPct) this.peakPlayerPct = pct;
      if (aliveCount <= 1 || pct >= 95) {
        this.phase = 'victory';
        sound.playVictory();
        this.spawnConfetti(player.centroidX, player.centroidY, 55);
        const xpGain = Math.max(200, Math.round(220 + this.peakPlayerPct * 8));
        const reward = calcMatchFeruzaReward({
          victory: true,
          rank: 1,
          conquered: player.conqueredCount,
          worldPct: this.peakPlayerPct,
          unitsBuilt: this.unitsBuilt,
          difficulty: this.difficulty,
        });
        this.lastFeruzaEarned = reward.total;
        this.lastFeruzaBreakdown = reward.breakdown;
        savePrefs({
          wins: this.getPrefsNum('wins') + 1,
          matches: this.getPrefsNum('matches') + 1,
          xp: this.getPrefsNum('xp') + xpGain,
          feruza: this.getPrefsNum('feruza') + reward.total,
          bestWorldPct: Math.max(this.getPrefsNum('bestWorldPct'), this.peakPlayerPct),
          totalConquered: this.getPrefsNum('totalConquered') + player.conqueredCount,
        });
        this.emitHud(true);
      }
    }

    const now = performance.now();
    this.news = this.news.filter((item) => now - item.createdAt < 7500);
  }

  private runAiDecision(n: Nation) {
    // 1. Build economy & defensive forts when threatened or wealthy
    if (n.atWarWith.size > 0 && n.gold > 9000 && n.forts < 3 && Math.random() < 0.35) {
      const fortCost = this.getBuildingCost('fort', n);
      if (n.gold >= fortCost) {
        n.gold -= fortCost;
        n.forts++;
        this.buildings.push({
          id: this.nextId++,
          type: 'fort',
          ownerId: n.id,
          gx: Math.max(2, Math.min(GRID_W - 3, Math.round(n.centroidX))),
          gy: Math.max(2, Math.min(GRID_H - 3, Math.round(n.centroidY))),
        });
      }
    } else if (n.gold > 12000 && Math.random() < 0.32 && n.cities < 7) {
      const cCost = this.getBuildingCost('city', n);
      if (n.gold >= cCost) {
        n.gold -= cCost;
        n.cities++;
      }
    } else if (n.gold > 9500 && Math.random() < 0.3 && n.factories < 6) {
      const fCost = this.getBuildingCost('factory', n);
      if (n.gold >= fCost) {
        n.gold -= fCost;
        n.factories++;
      }
    }

    // 2. Counter-attack aggressively if currently at war (real pushback!)
    if (n.atWarWith.size > 0 && n.troops > n.maxTroops * 0.28) {
      const enemies = Array.from(n.atWarWith.keys())
        .map((id) => this.getNationById(id))
        .filter((e): e is Nation => Boolean(e && e.alive && !n.allies.has(e.id)));
      if (enemies.length > 0) {
        const threat = enemies.sort((a, b) => b.tiles - a.tiles)[0];
        if (Math.random() < 0.65) {
          this.launchAttack(n.id, threat.id, 0.32 + Math.random() * 0.14);
        }
        // Threat coalition: if a neighbor is being crushed by a giant aggressor, pull another neighbor to ally & counter
        if (threat.isPlayer && threat.conqueredCount >= 2 && this.difficulty !== 'easy' && Math.random() < 0.14) {
          const nearby = this.nations.find(
            (o) =>
              o.alive &&
              o.id !== n.id &&
              !o.isPlayer &&
              !this.humanIds.has(o.id) &&
              !o.allies.has(threat.id) &&
              Math.hypot(o.centroidX - threat.centroidX, o.centroidY - threat.centroidY) < 95
          );
          if (nearby && !n.allies.has(nearby.id)) {
            const exp = this.gameTime + 60;
            n.allies.set(nearby.id, exp);
            nearby.allies.set(n.id, exp);
            nearby.atWarWith.set(threat.id, this.gameTime + 35);
            this.pushNews('ally', n, nearby);
            this.showToast(
              this.lang === 'uz'
                ? `${this.displayName(n)} va ${this.displayName(nearby)} sizga qarshi birlashdi!`
                : `${this.displayName(n)} & ${this.displayName(nearby)} formed a defense pact!`,
              '#fb923c',
              2.8
            );
          }
        }
        return;
      }
    }

    if (this.gameTime > 38 && n.gold > 38000 && n.atWarWith.size > 0 && Math.random() < 0.08) {
      const enemies = Array.from(n.atWarWith.keys());
      const target = this.getNationById(enemies[(Math.random() * enemies.length) | 0]);
      if (target && target.alive) {
        n.gold -= 30000;
        this.fireMissile(n.id, target.centroidX, target.centroidY, 'missile');
      }
    }

    const troopPct = n.troops / Math.max(1, n.maxTroops);
    if (troopPct < 0.46) return;
    if (Math.random() > Math.min(0.85, n.aggression * 0.85)) return;

    const nbId = this.findWeakestNeighbor(n);
    if (nbId > 0) {
      const nb = this.nations[nbId - 1];
      if (nb.alive && n.troops > nb.troops * 0.68) {
        this.launchAttack(n.id, nbId, 0.28 + Math.random() * 0.16);
      }
    } else if (n.coastalCount > 0 && troopPct > 0.72 && Math.random() < 0.06) {
      const candidates = this.nations.filter(
        (o) => o.alive && o.id !== n.id && !o.isPlayer && o.coastalCount > 0 && !n.allies.has(o.id)
      );
      if (candidates.length > 0) {
        const tgt = candidates[(Math.random() * candidates.length) | 0];
        this.tryLaunchNavalLanding(n, tgt, Math.floor(n.troops * 0.28));
      }
    }
  }

  private countFriendlyNeighbors(idx: number, friendlyId: number): number {
    const x = idx % GRID_W;
    const y = (idx / GRID_W) | 0;
    let c = 0;
    if (x > 0 && this.owners[idx - 1] === friendlyId) c++;
    if (x + 1 < GRID_W && this.owners[idx + 1] === friendlyId) c++;
    if (y > 0 && this.owners[idx - GRID_W] === friendlyId) c++;
    if (y + 1 < GRID_H && this.owners[idx + GRID_W] === friendlyId) c++;
    return c;
  }

  private updateWaves(dt: number) {
    const survivors: AttackWave[] = [];
    for (const w of this.waves) {
      const a = this.getNationById(w.attackerId);
      const d = this.getNationById(w.defenderId);
      if (!a || !d || !a.alive || !d.alive || w.troops <= 5 || a.allies.has(d.id)) {
        if (a && a.alive && w.troops > 5) a.troops = Math.min(a.maxTroops, a.troops + w.troops);
        continue;
      }

      a.troopsOnFronts += w.troops;
      if (w.frontier.length === 0) {
        const ref = this.collectBorderFrontier(a.id, d.id);
        if (ref.length === 0) {
          a.troops = Math.min(a.maxTroops, a.troops + w.troops);
          continue;
        }
        w.frontier = ref;
        w.inFrontier.fill(0);
        for (const f of ref) w.inFrontier[f] = 1;
      }

      const defDensity = Math.max(200, d.troops / Math.max(1, d.tiles * 0.55));
      const shieldMult = d.shieldTimer > 0 ? 1.9 : 1.0;
      // Calmer, readable frontline pacing (~3.5x smoother than before!)
      const steps = Math.min(7, Math.max(1, Math.round((w.troops / Math.max(700, defDensity)) * 0.18 + dt * 6)));
      let conqueredThisTick = 0;

      for (let s = 0; s < steps; s++) {
        if (w.frontier.length === 0 || w.troops <= 10) break;

        // Pick the smoothest, most cohesive frontier tile (most friendly neighbors!)
        let bestPos = 0;
        let bestScore = -999;
        const samples = Math.min(w.frontier.length, 18);
        for (let i = 0; i < samples; i++) {
          const pos = (Math.random() * w.frontier.length) | 0;
          const cand = w.frontier[pos];
          if (this.owners[cand] !== d.id) {
            bestPos = pos;
            bestScore = 999;
            break;
          }
          const fn = this.countFriendlyNeighbors(cand, a.id);
          const score = fn * 3 + Math.random() * 1.1;
          if (score > bestScore) {
            bestScore = score;
            bestPos = pos;
          }
        }

        const tile = w.frontier[bestPos];
        w.frontier[bestPos] = w.frontier[w.frontier.length - 1];
        w.frontier.pop();
        w.inFrontier[tile] = 0;

        if (this.owners[tile] !== d.id) continue;

        const tx = tile % GRID_W;
        const ty = (tile / GRID_W) | 0;
        w.frontX = tx + 0.5;
        w.frontY = ty + 0.5;

        let fortMult = 1.0;
        for (const b of this.buildings) {
          if (b.type === 'fort' && b.ownerId === d.id && Math.hypot(b.gx - tx, b.gy - ty) <= 15) {
            fortMult = 1.75;
            break;
          }
        }

        const techAtkMult = a.isPlayer ? 1 / (1 + this.tech.attack * 0.15) : 1.0;
        const empireAtkMult = a.empireFormed ? 0.85 : 1.0;
        const techDefMult = d.isPlayer ? 1 + this.tech.defense * 0.15 : 1.0;
        const genAtkMult =
          a.isPlayer && this.activeGeneral
            ? 1 / (GENERALS.find((x) => x.id === this.activeGeneral)?.attackMult || 1)
            : 1.0;
        const genDefMult =
          d.isPlayer && this.activeGeneral
            ? GENERALS.find((x) => x.id === this.activeGeneral)?.defenseMult || 1
            : 1.0;
        const ironDefMult = 1 + this.getOwnedMines(d.id).iron * 0.08;
        const satAtkMult = a.isPlayer && this.satelliteTimer > 0 ? 0.87 : 1.0;
        // Homeland defense + Capital garrison resistance so defenders fight back hard
        const nearCapital =
          d.capitalAlive &&
          d.capitalX !== undefined &&
          d.capitalY !== undefined &&
          Math.hypot(tx - d.capitalX, ty - d.capitalY) <= 22;
        const homelandDefMult = nearCapital ? 1.42 : 1.22;
        // Supply-line overextension friction keeps giant superpowers (like Russia) balanced
        const overextensionMult = 1 + Math.min(0.42, Math.max(0, (a.tiles - 1000) / 4800));
        const tileCost = Math.max(
          210,
          (320 + defDensity * 1.18) *
            fortMult *
            shieldMult *
            homelandDefMult *
            overextensionMult *
            techAtkMult *
            empireAtkMult *
            techDefMult *
            genAtkMult *
            genDefMult *
            ironDefMult *
            satAtkMult *
            (a.isPlayer && this.difficulty === 'easy' ? 0.75 : 1.0)
        );
        const defTroopLoss = Math.min(d.troops, defDensity * 0.85);

        if (w.troops >= tileCost * 0.6) {
          w.troops -= tileCost;
          w.lostAccum += tileCost;
          d.troops = Math.max(0, d.troops - defTroopLoss);
          this.transferTile(tile, a.id, d.id);
          conqueredThisTick++;
          if (Math.random() < 0.08) {
            this.shellTracers.push({
              x1: a.centroidX + (tx - a.centroidX) * 0.75,
              y1: a.centroidY + (ty - a.centroidY) * 0.75,
              x2: tx + 0.5,
              y2: ty + 0.5,
              color: a.isPlayer ? '#fde047' : '#fb7185',
              life: 0,
              maxLife: 0.25,
            });
          }

          const nbs = [
            tx > 0 ? tile - 1 : -1,
            tx + 1 < GRID_W ? tile + 1 : -1,
            ty > 0 ? tile - GRID_W : -1,
            ty + 1 < GRID_H ? tile + GRID_W : -1,
          ];
          for (const nb of nbs) {
            if (nb < 0 || this.owners[nb] !== d.id) continue;
            // Anti-speckle polish: auto-absorb isolated enemy pixel surrounded on >=3 sides!
            if (this.countFriendlyNeighbors(nb, a.id) >= 3) {
              this.transferTile(nb, a.id, d.id);
              conqueredThisTick++;
            } else if (!w.inFrontier[nb]) {
              w.inFrontier[nb] = 1;
              w.frontier.push(nb);
            }
          }

          if (d.tiles <= 0) {
            a.troops = Math.min(a.maxTroops, a.troops + w.troops);
            w.troops = 0;
            this.eliminateNation(d, a);
            break;
          }
        } else {
          d.troops = Math.max(0, d.troops - w.troops * 0.5);
          w.lostAccum += w.troops;
          w.troops = 0;
          break;
        }
      }

      if (conqueredThisTick > 0 && this.gameTime - w.lastFxTime > 0.85) {
        w.lastFxTime = this.gameTime;
        const important = a.isPlayer || d.isPlayer || w.lostAccum > 6500;
        if (important && this.explosions.length < 30) {
          this.explosions.push({
            id: this.nextId++,
            x: w.frontX,
            y: w.frontY,
            radius: 1,
            maxRadius: 4.5 + Math.random() * 2.5,
            life: 0,
            maxLife: 0.45,
            kind: 'battle',
            color: '#fb923c',
          });
          // Sparks fly on active front
          for (let sp = 0; sp < 4; sp++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 6 + Math.random() * 14;
            this.particles.push({
              x: w.frontX,
              y: w.frontY,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 1.1,
              color: sp % 2 === 0 ? '#fde047' : '#fb923c',
              alpha: 1,
              life: 0,
              maxLife: 0.35 + Math.random() * 0.25,
              kind: 'spark',
            });
          }
          if (a.isPlayer || d.isPlayer) sound.playExplosion(false);
        }
        if (w.lostAccum >= 2200) {
          this.spawnBattleNumber(
            w.frontX,
            w.frontY,
            formatShort(w.lostAccum),
            a.isPlayer ? '#4ade80' : '#ff4d6d',
            a.iso,
            important ? 1.02 : 0.82
          );
          w.lostAccum = 0;
        }
      }

      if (w.troops > 5 && d.alive) survivors.push(w);
    }
    this.waves = survivors;
  }

  private updateTanks(dt: number) {
    const keep: TankUnit[] = [];
    for (const tk of this.tanks) {
      tk.life += dt;
      const owner = this.getNationById(tk.ownerId);
      const target = this.getNationById(tk.targetId);
      if (!owner || !owner.alive || tk.life > 19 || tk.hp <= 0) continue;

      const dx = tk.targetX - tk.x;
      const dy = tk.targetY - tk.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.2) {
        tk.angle = Math.atan2(dy, dx);
        tk.x += (dx / dist) * 11 * dt;
        tk.y += (dy / dist) * 11 * dt;
        if (Math.random() < 0.32) {
          this.particles.push({
            x: tk.x - Math.cos(tk.angle) * 1.4,
            y: tk.y - Math.sin(tk.angle) * 1.4,
            vx: (Math.random() - 0.5) * 2,
            vy: -1.5,
            size: 1.5,
            color: 'rgba(203,213,225,0.65)',
            alpha: 0.7,
            life: 0,
            maxLife: 0.6,
            kind: 'smoke',
          });
        }
      }

      tk.fireCooldown -= dt;
      if (tk.fireCooldown <= 0) {
        tk.fireCooldown = 1.05;
        const bx = Math.floor(tk.x);
        const by = Math.floor(tk.y);
        let captured = 0;
        for (let oy = -2; oy <= 2; oy++) {
          for (let ox = -2; ox <= 2; ox++) {
            const nx = bx + ox;
            const ny = by + oy;
            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
            const idx = ny * GRID_W + nx;
            const o = this.owners[idx];
            if (o > 0 && o !== tk.ownerId && !owner.allies.has(o)) {
              const victim = this.nations[o - 1];
              if (victim.alive) {
                this.transferTile(idx, tk.ownerId, o);
                victim.troops = Math.max(0, victim.troops - Math.min(victim.troops, 950));
                captured++;
                if (victim.tiles <= 0) this.eliminateNation(victim, owner);
              }
            }
          }
        }
        if (captured > 0 || (target && target.alive)) {
          this.explosions.push({
            id: this.nextId++,
            x: tk.x + Math.cos(tk.angle) * 1.8,
            y: tk.y + Math.sin(tk.angle) * 1.8,
            radius: 1,
            maxRadius: 4,
            life: 0,
            maxLife: 0.35,
            kind: 'battle',
            color: '#facc15',
          });
          sound.playTank();
        }
        // Re-aim at nearest alive enemy tile if reached destination
        if (dist < 2.2 && target && target.alive) {
          tk.targetX = target.centroidX + (Math.random() - 0.5) * 10;
          tk.targetY = target.centroidY + (Math.random() - 0.5) * 10;
        }
      }
      keep.push(tk);
    }
    this.tanks = keep;
  }

  private updateJets(dt: number) {
    const keep: FighterJet[] = [];
    for (const j of this.jets) {
      j.progress += j.speed * dt;
      j.x = j.startX + (j.endX - j.startX) * j.progress;
      j.y = j.startY + (j.endY - j.startY) * j.progress;

      // Twin contrail smoke
      if (Math.random() < 0.7) {
        this.particles.push({
          x: j.x - Math.cos(j.angle) * 1.8,
          y: j.y - Math.sin(j.angle) * 1.8,
          vx: (Math.random() - 0.5) * 1.2,
          vy: (Math.random() - 0.5) * 1.2,
          size: 1.6,
          color: '#e2e8f0',
          alpha: 0.75,
          life: 0,
          maxLife: 0.75,
          kind: 'smoke',
        });
      }

      // Drop 4 sequential carpet bombs near target
      const distToTarget = Math.hypot(j.x - j.targetX, j.y - j.targetY);
      if (distToTarget < 14 && j.bombsDropped < 4 && j.progress > 0.3) {
        const threshold = 0.52 + j.bombsDropped * 0.085;
        if (j.progress >= threshold || distToTarget < 8 - j.bombsDropped * 2.2) {
          j.bombsDropped++;
          const bx = j.x + (Math.random() - 0.5) * 4;
          const by = j.y + (Math.random() - 0.5) * 4;
          this.dropBombAt(j.ownerId, bx, by);
        }
      }

      if (j.progress < 1) keep.push(j);
    }
    this.jets = keep;
  }

  private dropBombAt(ownerId: number, x: number, y: number) {
    sound.playExplosion(false);
    this.screenShake = Math.min(6, this.screenShake + 1.8);
    this.explosions.push({
      id: this.nextId++,
      x,
      y,
      radius: 1.2,
      maxRadius: 6.5,
      life: 0,
      maxLife: 0.55,
      kind: 'bomb',
      color: '#fb923c',
    });
    const gx = Math.floor(x);
    const gy = Math.floor(y);
    const hit = new Map<number, number>();
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dy * dy > 10) continue;
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
        const idx = ny * GRID_W + nx;
        const o = this.owners[idx];
        if (o > 0 && o !== ownerId) {
          hit.set(o, (hit.get(o) || 0) + 1);
          this.scorchMask[idx] = Math.min(0.65, this.scorchMask[idx] + 0.35);
          this.markDirty(idx);
        }
      }
    }
    for (const [vid, tiles] of hit) {
      const v = this.nations[vid - 1];
      if (!v.alive) continue;
      const dmg = Math.round(Math.min(v.troops * 0.08, 1200 + tiles * 260) * (v.shieldTimer > 0 ? 0.5 : 1));
      v.troops = Math.max(0, v.troops - dmg);
      if (dmg > 600) this.spawnBattleNumber(x, y, `-${formatShort(dmg)}`, '#fb923c', undefined, 0.85);
    }
  }

  private updateBoats(dt: number) {
    const keep: Boat[] = [];
    for (const b of this.boats) {
      const owner = this.getNationById(b.ownerId);
      if (!owner || !owner.alive || b.hp <= 0) continue;

      // Water wake trail
      if (Math.random() < 0.45) {
        this.particles.push({
          x: b.x,
          y: b.y,
          vx: (Math.random() - 0.5) * 1.2,
          vy: (Math.random() - 0.5) * 1.2,
          size: 1.5,
          color: 'rgba(186, 230, 253, 0.8)',
          alpha: 0.65,
          life: 0,
          maxLife: 0.7,
          kind: 'wake',
        });
      }

      if (b.kind === 'transport') {
        const dx = b.targetX - b.x;
        const dy = b.targetY - b.y;
        const dist = Math.hypot(dx, dy);
        const boatSpeed = 13 + owner.ports * 2.5;
        if (dist < 2.2) {
          const gx = Math.max(0, Math.min(GRID_W - 1, Math.floor(b.targetX)));
          const gy = Math.max(0, Math.min(GRID_H - 1, Math.floor(b.targetY)));
          const idx = gy * GRID_W + gx;
          const victimId = this.owners[idx];
          const victim = this.getNationById(victimId);
          if (victim && victim.alive && victim.id !== owner.id) {
            this.transferTile(idx, owner.id, victim.id);
            this.explosions.push({
              id: this.nextId++,
              x: gx + 0.5,
              y: gy + 0.5,
              radius: 1,
              maxRadius: 4.5,
              life: 0,
              maxLife: 0.45,
              kind: 'battle',
              color: '#38bdf8',
            });
            const ref = this.collectBorderFrontier(owner.id, victim.id);
            const inF = new Uint8Array(GRID_W * GRID_H);
            for (const f of ref) inF[f] = 1;
            this.waves.push({
              id: this.nextId++,
              attackerId: owner.id,
              defenderId: victim.id,
              troops: b.troops,
              frontier: ref,
              inFrontier: inF,
              lastFxTime: this.gameTime,
              lostAccum: 0,
              frontX: gx + 0.5,
              frontY: gy + 0.5,
            });
            if (victim.tiles <= 0) this.eliminateNation(victim, owner);
          } else {
            owner.troops = Math.min(owner.maxTroops, owner.troops + b.troops);
          }
          continue;
        }
        b.vx = (dx / dist) * boatSpeed;
        b.vy = (dy / dist) * boatSpeed;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      } else if (b.kind === 'submarine') {
        // Stealth torpedo hunter: patrols water, targets enemy warships & cargo ships!
        b.fireCooldown -= dt;
        const enemyShip = this.boats.find(
          (eb) => eb.ownerId !== b.ownerId && !owner.allies.has(eb.ownerId) && Math.hypot(eb.x - b.x, eb.y - b.y) < 42
        );
        const enemyCargo = this.tradeConvoys.find(
          (c) => c.ownerId !== b.ownerId && c.partnerId !== b.ownerId && !owner.allies.has(c.ownerId) && Math.hypot(c.x - b.x, c.y - b.y) < 38
        );
        if (enemyShip) {
          const d = Math.hypot(enemyShip.x - b.x, enemyShip.y - b.y);
          if (d > 14) {
            b.x += ((enemyShip.x - b.x) / d) * 11 * dt;
            b.y += ((enemyShip.y - b.y) / d) * 11 * dt;
          }
          if (b.fireCooldown <= 0 && d < 32) {
            b.fireCooldown = 1.4;
            enemyShip.hp -= 95;
            b.stealthTimer = 1.0; // surfaces briefly after launching torpedo
            this.explosions.push({
              id: this.nextId++,
              x: enemyShip.x,
              y: enemyShip.y,
              radius: 1,
              maxRadius: 4.5,
              life: 0,
              maxLife: 0.4,
              kind: 'battle',
              color: '#22d3ee',
            });
          }
        } else if (enemyCargo && b.fireCooldown <= 0) {
          const d = Math.hypot(enemyCargo.x - b.x, enemyCargo.y - b.y);
          if (d > 6) {
            b.x += ((enemyCargo.x - b.x) / d) * 11 * dt;
            b.y += ((enemyCargo.y - b.y) / d) * 11 * dt;
          } else {
            b.fireCooldown = 2.0;
            owner.gold += Math.round(enemyCargo.goldValue * 0.9);
            enemyCargo.hp = 0;
          }
        }
        b.stealthTimer = Math.max(0, (b.stealthTimer ?? 0) - dt);
      } else {
        b.fireCooldown -= dt;
        if (b.fireCooldown <= 0) {
          b.fireCooldown = 1.6;
          const enemyBoat = this.boats.find(
            (eb) => eb.ownerId !== b.ownerId && eb.kind !== 'submarine' && Math.hypot(eb.x - b.x, eb.y - b.y) < 34
          );
          if (enemyBoat) {
            enemyBoat.hp -= 65;
            this.explosions.push({
              id: this.nextId++,
              x: enemyBoat.x,
              y: enemyBoat.y,
              radius: 1,
              maxRadius: 4,
              life: 0,
              maxLife: 0.35,
              kind: 'battle',
              color: '#facc15',
            });
          } else {
            const bx = Math.floor(b.x);
            const by = Math.floor(b.y);
            let hit = false;
            for (let dy = -16; dy <= 16 && !hit; dy += 2) {
              for (let dx = -16; dx <= 16 && !hit; dx += 2) {
                const nx = bx + dx;
                const ny = by + dy;
                if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
                const o = this.owners[ny * GRID_W + nx];
                if (o > 0 && o !== b.ownerId && !owner.allies.has(o)) {
                  const enemy = this.nations[o - 1];
                  if (enemy.alive) {
                    const dmg = Math.min(enemy.troops, 2800);
                    enemy.troops = Math.max(0, enemy.troops - dmg);
                    this.explosions.push({
                      id: this.nextId++,
                      x: nx + 0.5,
                      y: ny + 0.5,
                      radius: 1,
                      maxRadius: 4.2,
                      life: 0,
                      maxLife: 0.4,
                      kind: 'battle',
                      color: '#fb923c',
                    });
                    hit = true;
                  }
                }
              }
            }
          }
        }
        const driftA = this.gameTime * 0.45 + b.id;
        b.x = Math.max(1, Math.min(GRID_W - 2, b.x + Math.cos(driftA) * 1.4 * dt));
        b.y = Math.max(1, Math.min(GRID_H - 2, b.y + Math.sin(driftA) * 1.4 * dt));
        const curIdx = Math.floor(b.y) * GRID_W + Math.floor(b.x);
        if (this.mapData.landMask[curIdx]) {
          b.x = b.targetX;
          b.y = b.targetY;
        }
      }
      keep.push(b);
    }
    this.boats = keep;
  }

  private updateMissiles(dt: number) {
    const keep: Missile[] = [];
    for (const m of this.missiles) {
      m.progress += m.speed * dt;
      // Exhaust smoke trail along parabolic arc
      if (Math.random() < 0.75) {
        const px = m.startX + (m.targetX - m.startX) * m.progress;
        const py = m.startY + (m.targetY - m.startY) * m.progress;
        this.particles.push({
          x: px,
          y: py,
          vx: (Math.random() - 0.5) * 1.4,
          vy: -1.5,
          size: m.kind === 'nuke' ? 2.2 : 1.4,
          color: m.kind === 'nuke' ? '#bef264' : '#e2e8f0',
          alpha: 0.75,
          life: 0,
          maxLife: 0.6,
          kind: 'smoke',
        });
      }

      if (m.intercepted && m.progress >= m.interceptProgress) {
        const px = m.startX + (m.targetX - m.startX) * m.progress;
        const py = m.startY + (m.targetY - m.startY) * m.progress;
        this.explosions.push({
          id: this.nextId++,
          x: px,
          y: py,
          radius: 1,
          maxRadius: 7.5,
          life: 0,
          maxLife: 0.55,
          kind: 'intercept',
          color: '#a78bfa',
        });
        this.floatingTexts.push({
          id: this.nextId++,
          x: px,
          y: py - 2,
          vx: 0,
          vy: -6,
          text: 'SAM!',
          color: '#c4b5fd',
          scale: 0.95,
          angle: 0,
          life: 0,
          maxLife: 1.0,
        });
        sound.playExplosion(false, this.calcPan(px));
        continue;
      }

      if (m.progress >= 1) {
        this.detonateMissile(m);
        continue;
      }
      keep.push(m);
    }
    this.missiles = keep;
  }

  private detonateMissile(m: Missile) {
    const owner = this.getNationById(m.ownerId);
    const tx = Math.floor(m.targetX);
    const ty = Math.floor(m.targetY);
    const isNuke = m.kind === 'nuke';

    if (isNuke) {
      sound.playNuke(this.calcPan(m.targetX));
      this.screenShake = Math.min(14, this.screenShake + 11);
      this.screenFlash = 0.72;
      this.radiationZones.push({
        id: this.nextId++,
        x: m.targetX,
        y: m.targetY,
        radius: 18,
        life: 0,
        maxLife: 24,
      });
    } else {
      sound.playExplosion(true, this.calcPan(m.targetX));
      this.screenShake = Math.min(8, this.screenShake + 4.5);
    }

    this.explosions.push({
      id: this.nextId++,
      x: m.targetX,
      y: m.targetY,
      radius: 2,
      maxRadius: isNuke ? 32 : 18,
      life: 0,
      maxLife: isNuke ? 2.1 : 0.85,
      kind: isNuke ? 'nuke' : 'missile',
      color: isNuke ? '#a3e635' : '#ff6b35',
    });

    // Sparks burst
    const spCount = isNuke ? 28 : 12;
    for (let i = 0; i < spCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (isNuke ? 16 : 8) + Math.random() * (isNuke ? 28 : 14);
      this.particles.push({
        x: m.targetX,
        y: m.targetY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: isNuke ? 2 : 1.3,
        color: isNuke ? (i % 2 === 0 ? '#fde047' : '#84cc16') : '#fb923c',
        alpha: 1,
        life: 0,
        maxLife: isNuke ? 1.2 : 0.55,
        kind: 'spark',
      });
    }

    const victimSet = new Map<number, number>();
    const blastR = isNuke ? 17 : 9;
    for (let dy = -blastR; dy <= blastR; dy++) {
      for (let dx = -blastR; dx <= blastR; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > blastR * blastR) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
        const idx = ny * GRID_W + nx;
        const falloff = 1 - Math.sqrt(d2) / blastR;
        if (this.mapData.landMask[idx]) {
          this.scorchMask[idx] = Math.min(1, this.scorchMask[idx] + falloff * (isNuke ? 1.05 : 0.55));
          this.markDirty(idx);
        }
        const o = this.owners[idx];
        if (o > 0 && o !== m.ownerId) {
          victimSet.set(o, (victimSet.get(o) || 0) + 1);
          for (let bi = this.buildings.length - 1; bi >= 0; bi--) {
            const b = this.buildings[bi];
            if (b.gx === nx && b.gy === ny && b.ownerId === o) {
              const bn = this.nations[o - 1];
              if (b.type === 'city') bn.cities = Math.max(0, bn.cities - 1);
              else if (b.type === 'factory') bn.factories = Math.max(0, bn.factories - 1);
              else if (b.type === 'port') bn.ports = Math.max(0, bn.ports - 1);
              else if (b.type === 'fort') bn.forts = Math.max(0, bn.forts - 1);
              else if (b.type === 'sam') bn.sams = Math.max(0, bn.sams - 1);
              this.buildings.splice(bi, 1);
            }
          }
        }
      }
    }

    for (const [vid, hitTiles] of victimSet) {
      const v = this.nations[vid - 1];
      if (!v.alive) continue;
      const dmgPct =
        (isNuke ? Math.min(0.68, 0.34 + hitTiles * 0.004) : Math.min(0.42, 0.14 + hitTiles * 0.004)) *
        (v.shieldTimer > 0 ? 0.5 : 1);
      const dmg = Math.round(v.troops * dmgPct);
      v.troops = Math.max(0, v.troops - dmg);
      v.mood = 'panic';
      v.moodTimer = isNuke ? 5 : 3;
      this.spawnBattleNumber(
        m.targetX,
        m.targetY,
        isNuke ? `☢ -${formatShort(dmg)}` : `-${formatShort(dmg)}`,
        isNuke ? '#a3e635' : '#ff4d6d',
        owner?.iso,
        isNuke ? 1.4 : 1.2
      );
    }
  }

  private updateEffects(dt: number) {
    this.floatingTexts = this.floatingTexts.filter((f) => {
      f.life += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy *= 0.94;
      return f.life < f.maxLife;
    });
    this.explosions = this.explosions.filter((e) => {
      e.life += dt;
      const p = e.life / e.maxLife;
      e.radius = e.maxRadius * (1 - Math.pow(1 - p, 2));
      return e.life < e.maxLife;
    });
    this.speechBubbles = this.speechBubbles.filter((b) => {
      b.life += dt;
      const n = this.getNationById(b.nationId);
      if (n && n.alive) {
        b.x = n.centroidX;
        b.y = n.centroidY;
      }
      return b.life < b.maxLife;
    });
    this.particles = this.particles.filter((p) => {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'confetti') {
        p.vy += 18 * dt;
        p.vx *= 0.97;
        p.rot = (p.rot || 0) + (p.vrot || 0) * dt;
      } else if (p.kind === 'spark') {
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
      return p.life < p.maxLife;
    });
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
  }

  private spawnTradeBetween(a: Nation, b: Nation): boolean {
    if (!a.alive || !b.alive || this.tradeConvoys.length >= 14) return false;
    const dist = Math.hypot(a.centroidX - b.centroidX, a.centroidY - b.centroidY);
    if (dist < 10) return false;

    const aPort = this.buildings.find((bl) => bl.ownerId === a.id && bl.type === 'port');
    const bPort = this.buildings.find((bl) => bl.ownerId === b.id && bl.type === 'port');

    // Sea cargo ship if both nations have coastal tiles/ports and water sits between them
    let kind: 'cargo_ship' | 'caravan' = 'caravan';
    let sx = a.centroidX;
    let sy = a.centroidY;
    let tx = b.centroidX;
    let ty = b.centroidY;

    if ((aPort && bPort) || (a.coastalCount > 0 && b.coastalCount > 0 && Math.random() < 0.45)) {
      const midIdx = Math.floor((sy + ty) * 0.5) * GRID_W + Math.floor((sx + tx) * 0.5);
      if (midIdx >= 0 && midIdx < this.mapData.landMask.length && !this.mapData.landMask[midIdx]) {
        kind = 'cargo_ship';
        if (aPort) {
          sx = aPort.gx + 0.5;
          sy = aPort.gy + 0.5;
        }
        if (bPort) {
          tx = bPort.gx + 0.5;
          ty = bPort.gy + 0.5;
        }
      }
    }

    if (kind === 'caravan') {
      const aHub = this.buildings.find((bl) => bl.ownerId === a.id && (bl.type === 'city' || bl.type === 'factory'));
      const bHub = this.buildings.find((bl) => bl.ownerId === b.id && (bl.type === 'city' || bl.type === 'factory'));
      if (aHub) {
        sx = aHub.gx + 0.5;
        sy = aHub.gy + 0.5;
      }
      if (bHub) {
        tx = bHub.gx + 0.5;
        ty = bHub.gy + 0.5;
      }
    }

    const goldValue = Math.round((kind === 'cargo_ship' ? 2400 : 1650) + Math.min(2400, dist * 16));
    this.tradeConvoys.push({
      id: this.nextId++,
      ownerId: a.id,
      partnerId: b.id,
      kind,
      startX: sx,
      startY: sy,
      x: sx,
      y: sy,
      targetX: tx,
      targetY: ty,
      angle: Math.atan2(ty - sy, tx - sx),
      goldValue,
      hp: 40,
      maxHp: 40,
    });
    return true;
  }

  private updateTradeConvoys(dt: number) {
    this.tradeSpawnTimer -= dt;
    if (this.tradeSpawnTimer <= 0) {
      this.tradeSpawnTimer = 5.2 + Math.random() * 2.5;
      const p = this.getNationById(this.playerId);
      if (p && p.alive) {
        const playerActive = this.tradeConvoys.filter(
          (c) => c.ownerId === p.id || c.partnerId === p.id
        ).length;
        if (playerActive < 4) {
          // Prefer allies or player's own city/factory/port network
          const allyIds = Array.from(p.allies.keys());
          if (allyIds.length > 0 && Math.random() < 0.72) {
            const ally = this.getNationById(allyIds[(Math.random() * allyIds.length) | 0]);
            if (ally && ally.alive) this.spawnTradeBetween(p, ally);
          } else {
            const pHubs = this.buildings.filter(
              (b) => b.ownerId === p.id && (b.type === 'city' || b.type === 'factory' || b.type === 'port')
            );
            if (pHubs.length >= 2) {
              const aB = pHubs[(Math.random() * pHubs.length) | 0];
              const bB = pHubs[(Math.random() * pHubs.length) | 0];
              if (aB !== bB && Math.hypot(aB.gx - bB.gx, aB.gy - bB.gy) >= 8) {
                const isShip = aB.type === 'port' && bB.type === 'port';
                this.tradeConvoys.push({
                  id: this.nextId++,
                  ownerId: p.id,
                  partnerId: p.id,
                  kind: isShip ? 'cargo_ship' : 'caravan',
                  startX: aB.gx + 0.5,
                  startY: aB.gy + 0.5,
                  x: aB.gx + 0.5,
                  y: aB.gy + 0.5,
                  targetX: bB.gx + 0.5,
                  targetY: bB.gy + 0.5,
                  angle: Math.atan2(bB.gy - aB.gy, bB.gx - aB.gx),
                  goldValue: isShip ? 2200 : 1400,
                  hp: 40,
                  maxHp: 40,
                });
              }
            } else {
              // Friendly trade convoy with a peaceful non-war neighbor so map feels alive
              const peaceful = this.nations.find(
                (n) =>
                  n.alive &&
                  n.id !== p.id &&
                  !p.atWarWith.has(n.id) &&
                  !n.atWarWith.has(p.id) &&
                  Math.hypot(n.centroidX - p.centroidX, n.centroidY - p.centroidY) < 95
              );
              if (peaceful) this.spawnTradeBetween(p, peaceful);
            }
          }
        }
      }

      // A few background AI convoys for a living world
      if (this.tradeConvoys.length < 10) {
        const alive = this.nations.filter((n) => n.alive && n.tiles > 80);
        if (alive.length >= 2) {
          const a = alive[(Math.random() * alive.length) | 0];
          const b = alive[(Math.random() * alive.length) | 0];
          if (a.id !== b.id && !a.atWarWith.has(b.id) && Math.hypot(a.centroidX - b.centroidX, a.centroidY - b.centroidY) < 110) {
            this.spawnTradeBetween(a, b);
          }
        }
      }
    }

    this.tradeConvoys = this.tradeConvoys.filter((c) => {
      const owner = this.getNationById(c.ownerId);
      const partner = this.getNationById(c.partnerId);
      if (!owner?.alive || !partner?.alive) return false;

      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const dist = Math.hypot(dx, dy);
      const spd = c.kind === 'cargo_ship' ? 8.5 : 6.8;
      if (dist <= spd * dt + 1.2) {
        // Arrived! Reward both nations with gold
        owner.gold += c.goldValue;
        if (partner.id !== owner.id) partner.gold += Math.round(c.goldValue * 0.65);
        if (owner.isPlayer || partner.isPlayer) {
          this.floatingTexts.push({
            id: this.nextId++,
            x: c.targetX,
            y: c.targetY - 2,
            vx: 0,
            vy: -6.5,
            text: `+$${formatShort(c.goldValue)}`,
            color: '#facc15',
            scale: 0.85,
            angle: 0,
            life: 0,
            maxLife: 1.4,
          });
        }
        return false;
      }

      c.angle = Math.atan2(dy, dx);
      c.x += (dx / dist) * spd * dt;
      c.y += (dy / dist) * spd * dt;

      // Subtle wake/dust particles
      if (Math.random() < (c.kind === 'cargo_ship' ? 0.35 : 0.2)) {
        this.particles.push({
          x: c.x - Math.cos(c.angle) * 1.6,
          y: c.y - Math.sin(c.angle) * 1.6,
          vx: (Math.random() - 0.5) * 1.2,
          vy: (Math.random() - 0.5) * 1.2,
          size: c.kind === 'cargo_ship' ? 1.1 : 0.8,
          color: c.kind === 'cargo_ship' ? '#bae6fd' : '#fde68a',
          alpha: 0.55,
          life: 0,
          maxLife: 0.65,
          kind: c.kind === 'cargo_ship' ? 'wake' : 'smoke',
        });
      }

      // Check wartime interception raid by enemy ships, tanks, or enemy territory
      const gx = Math.floor(c.x);
      const gy = Math.floor(c.y);
      if (gx >= 0 && gx < GRID_W && gy >= 0 && gy < GRID_H) {
        const tileOwner = this.owners[gy * GRID_W + gx];
        if (
          tileOwner > 0 &&
          tileOwner !== c.ownerId &&
          tileOwner !== c.partnerId &&
          (owner.atWarWith.has(tileOwner) || this.nations[tileOwner - 1]?.atWarWith.has(c.ownerId))
        ) {
          const raider = this.nations[tileOwner - 1];
          if (raider?.alive) {
            const stolen = Math.round(c.goldValue * 0.75);
            raider.gold += stolen;
            this.explosions.push({
              id: this.nextId++,
              x: c.x,
              y: c.y,
              radius: 1,
              maxRadius: 4.5,
              life: 0,
              maxLife: 0.45,
              kind: 'battle',
              color: '#facc15',
            });
            if (owner.isPlayer || raider.isPlayer) {
              this.floatingTexts.push({
                id: this.nextId++,
                x: c.x,
                y: c.y - 2,
                vx: 0,
                vy: -7,
                text: raider.isPlayer ? `+$${formatShort(stolen)}` : `-$${formatShort(stolen)}`,
                color: raider.isPlayer ? '#facc15' : '#fb7185',
                scale: 0.82,
                angle: -0.05,
                life: 0,
                maxLife: 1.3,
              });
            }
            return false;
          }
        }
      }

      // Check enemy warship/tank proximity raid
      for (const b of this.boats) {
        if (b.ownerId !== c.ownerId && b.ownerId !== c.partnerId && Math.hypot(b.x - c.x, b.y - c.y) < 4.5) {
          const raider = this.getNationById(b.ownerId);
          if (raider && (owner.atWarWith.has(raider.id) || raider.atWarWith.has(owner.id))) {
            raider.gold += Math.round(c.goldValue * 0.8);
            this.explosions.push({
              id: this.nextId++,
              x: c.x,
              y: c.y,
              radius: 1,
              maxRadius: 5,
              life: 0,
              maxLife: 0.5,
              kind: 'battle',
              color: '#fbbf24',
            });
            return false;
          }
        }
      }

      return true;
    });
  }

  public getRankedNations(): Nation[] {
    return this.nations
      .filter((n) => n.alive && n.tiles > 0)
      .sort((a, b) => b.tiles - a.tiles || b.troops - a.troops);
  }

  public emitHud(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 140) return;
    this.lastHudEmit = now;

    const ranked = this.getRankedNations();
    const totalLand = Math.max(1, this.mapData.totalLandTiles);
    const p = this.getNationById(this.playerId);
    const pRankIdx = p ? ranked.findIndex((n) => n.id === p.id) : -1;
    const pRank = pRankIdx >= 0 ? pRankIdx + 1 : ranked.length + 1;

    const topRows = ranked.slice(0, 4).map((n, idx) => ({
      rank: idx + 1,
      id: n.id,
      iso: n.iso,
      name: n.name,
      nameUz: n.nameUz,
      label: n.isPlayer ? this.playerName : this.displayName(n),
      worldPct: (n.tiles / totalLand) * 100,
      troops: n.troops,
      color: n.color,
      isPlayer: n.isPlayer,
      isRemote: this.remoteIsos.has(n.iso),
    }));

    if (p && p.alive && pRank > 4) {
      topRows.push({
        rank: pRank,
        id: p.id,
        iso: p.iso,
        name: p.name,
        nameUz: p.nameUz,
        label: this.playerName,
        worldPct: (p.tiles / totalLand) * 100,
        troops: p.troops,
        color: p.color,
        isPlayer: true,
        isRemote: false,
      });
    }

    const sel = this.getNationById(this.selectedNationId);
    const selRankIdx = sel ? ranked.findIndex((n) => n.id === sel.id) : -1;
    const allyWarTarget = sel ? this.getPlayerWarTarget(sel.id) : undefined;

    const buildingCosts = {} as Record<BuildingType, number>;
    for (const def of BUILDING_DEFS) {
      buildingCosts[def.id] = this.getBuildingCost(def.id, p);
    }

    const activeToast =
      this.toast && now < this.toast.until
        ? { text: this.toast.text, color: this.toast.color, id: this.toast.id }
        : null;

    const coalition: CoalitionInfo | null =
      p && this.coalitionName
        ? {
            name: this.coalitionName,
            leaderId: p.id,
            members: [
              { id: p.id, iso: p.iso, name: this.displayName(p), color: p.color },
              ...Array.from(p.allies.keys())
                .map((id) => this.getNationById(id))
                .filter((n): n is Nation => Boolean(n && n.alive))
                .map((n) => ({ id: n.id, iso: n.iso, name: this.displayName(n), color: n.color })),
            ],
            bonusGoldRate: p.allies.size * 120,
          }
        : null;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      mapId: this.mapId,
      aliveCount: ranked.length,
      totalNations: this.nations.length,
      gameTime: this.gameTime,
      speed: this.speed,
      tradeCount: this.tradeConvoys.length,
      tech: { ...this.tech },
      planningMode: this.planningMode,
      sandboxBrush: this.sandboxBrush,
      sandboxFounded: this.sandboxFounded,
      empireRise: this.empireRise,
      coalition,
      replayCount: this.replayFrames.length,
      arrowsCount: this.arrows.length,
      scenario: this.scenario,
      activeGeneral: this.activeGeneral,
      satelliteTimer: this.satelliteTimer,
      capturedLeader: this.capturedLeader,
      ownedMines: this.getOwnedMines(this.playerId),
      resources: p
        ? {
            population: Math.round(p.tiles * 85_000 + p.cities * 650_000),
            oil: Math.floor(this.oil),
            oilRate: this.oilRate,
            iron: Math.floor(this.iron),
            ironRate: this.ironRate,
          }
        : undefined,
      stockpile: { ...this.stockpile },
      activeUnits: {
        tank: this.tanks.filter((u) => u.ownerId === this.playerId).length,
        jet: this.jets.filter((u) => u.ownerId === this.playerId).length,
        warship: this.boats.filter((b) => b.ownerId === this.playerId && b.kind === 'warship').length,
        submarine: this.boats.filter((b) => b.ownerId === this.playerId && b.kind === 'submarine').length,
        paratrooper: this.paratroopers.filter((pr) => pr.ownerId === this.playerId).length,
      },
      factoryQueue: this.factoryQueue.map((j) => ({ ...j })),
      factoryAutoFocus: this.factoryAutoFocus,
      incomeBreakdown: p ? this.getIncomeBreakdown(p) : undefined,
      trainsCount: this.trains.filter((tr) => tr.ownerId === this.playerId).length,
      bridgesCount: this.bridges.length,
      sandboxTool: this.sandboxTool,
      customMotto: this.customMotto,
      musicEnabled: sound.isMusicEnabled(),
      nightMode: this.nightMode,
      autoGeneralOn: this.autoGeneralOn,
      hasSave: this.hasSavedCampaign(),
      blockadedPortsCount: this.blockadedPorts.size,
      hoverPreview: (() => {
        if (!p || !p.alive || this.hoveredNationId <= 0 || this.hoveredNationId === p.id) return null;
        const hn = this.getNationById(this.hoveredNationId);
        if (!hn || !hn.alive) return null;
        const send = Math.max(1, p.troops * this.attackRatio);
        const ratio = send / Math.max(1, hn.troops * 0.72);
        const winPct = Math.max(5, Math.min(98, Math.round(50 * ratio)));
        return {
          name: this.lang === 'uz' ? hn.nameUz : hn.name,
          troops: hn.troops,
          winPct,
          isAlly: p.allies.has(hn.id),
        };
      })(),
      equippedHat: this.equippedHat,
      equippedAura: this.equippedAura,
      unlockedCosmetics: Array.from(this.unlockedCosmetics),
      chokepoints:
        this.mapId === 'world'
          ? GameEngine.STRATEGIC_POINTS.map((sp) => {
              const ownerId = this.getChokepointOwnerId(sp.gx, sp.gy);
              const owner = ownerId > 0 ? this.getNationById(ownerId) : undefined;
              return {
                ...sp,
                ownerId,
                ownerIso: owner?.iso || '',
              };
            })
          : [],
      matchStats: {
        unitsBuilt: this.unitsBuilt,
        battlesWon: p?.conqueredCount || this.battlesWon,
        goldEarned: Math.round(p ? p.goldRate * Math.max(1, this.gameTime * 0.5) : 0),
        feruzaEarned: this.lastFeruzaEarned,
        feruzaBreakdown: this.lastFeruzaBreakdown,
        mvpLabel: p
          ? p.conqueredCount >= 6
            ? this.lang === 'uz'
              ? 'Buyuk Fathkor'
              : 'Grand Conqueror'
            : this.unitsBuilt >= 5
              ? this.lang === 'uz'
                ? 'Sanoat Ustasi'
                : 'Factory Master'
              : this.lang === 'uz'
                ? 'Sarkarda'
                : 'Commander'
          : 'Commander',
      },
      player: p
        ? {
            id: p.id,
            iso: p.iso,
            name: p.name,
            nameUz: p.nameUz,
            color: p.color,
            tiles: p.tiles,
            worldPct: (p.tiles / totalLand) * 100,
            troops: p.troops,
            maxTroops: p.maxTroops,
            troopRate: p.troopRate,
            gold: p.gold,
            goldRate: p.goldRate,
            rank: pRank,
            onFrontsPct:
              p.troops + p.troopsOnFronts > 0
                ? Math.round((p.troopsOnFronts / (p.troops + p.troopsOnFronts)) * 100)
                : 0,
            shieldTimer: p.shieldTimer,
            conquered: p.conqueredCount,
            peakPct: this.peakPlayerPct,
            missilesFired: this.missilesFired,
            buildings: {
              city: p.cities,
              factory: p.factories,
              port: p.ports,
              fort: p.forts,
              sam: p.sams,
            },
            alive: p.alive,
            empireFormed: p.empireFormed,
            capitalName: p.capitalName,
          }
        : null,
      topRows,
      news: [...this.news],
      selectedNation:
        sel && sel.alive && !sel.isPlayer
          ? (() => {
              const leader = getLeaderForNation(sel.iso, this.displayName(sel));
              return {
                id: sel.id,
                iso: sel.iso,
                name: sel.name,
                nameUz: sel.nameUz,
                color: sel.color,
                troops: sel.troops,
                worldPct: (sel.tiles / totalLand) * 100,
                gold: sel.gold,
                rank: selRankIdx >= 0 ? selRankIdx + 1 : ranked.length,
                isAlly: Boolean(p?.allies.has(sel.id)),
                allySeconds: p?.allies.has(sel.id)
                  ? Math.max(0, Math.ceil(p.allies.get(sel.id)! - this.gameTime))
                  : 0,
                isAtWar: Boolean(p?.atWarWith.has(sel.id) || sel.atWarWith.has(p?.id ?? -1)),
                canCallAllyAttack: Boolean(p?.allies.has(sel.id) && allyWarTarget),
                allyWarTargetName: allyWarTarget
                  ? this.lang === 'uz'
                    ? allyWarTarget.nameUz
                    : allyWarTarget.name
                  : '',
                truceSeconds: p?.truceWith?.has(sel.id)
                  ? Math.max(0, Math.ceil(p.truceWith.get(sel.id)! - this.gameTime))
                  : 0,
                tradePactSeconds: p?.tradePactWith?.has(sel.id)
                  ? Math.max(0, Math.ceil(p.tradePactWith.get(sel.id)! - this.gameTime))
                  : 0,
                unrestPct: Math.min(100, Math.round(sel.unrest || 0)),
                leaderName: leader.name,
                leaderTitle: leader.title[this.lang],
                leaderPortrait: leader.portrait,
                isVassal: Boolean(sel.vassalOf && sel.vassalOf > 0),
                vassalOfName: sel.vassalOf ? this.displayName(this.getNationById(sel.vassalOf)!) : '',
              };
            })()
          : null,
      buildingCosts,
      activeTool: this.activeTool,
      attackRatio: this.attackRatio,
      toast: activeToast,
    });
  }

  // --- Factory Production Queue API (no infinite unit spam!) ---
  public setFactoryAutoFocus(focus: 'off' | ProducedUnitId) {
    this.factoryAutoFocus = focus;
    this.emitHud(true);
  }

  public queueUnitProduction(unit: ProducedUnitId, silent = false): boolean {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive) return false;
    if (this.factoryQueue.length >= 6) {
      if (!silent) {
        sound.playError();
        this.showToast(
          this.lang === 'uz' ? "Ishlab chiqarish navbati to'lgan (maks 6)" : 'Factory queue is full (max 6)',
          '#fb7185'
        );
      }
      return false;
    }
    const recipe = getProductionRecipe(unit);
    if (recipe.needsPort && p.ports <= 0) {
      if (!silent) {
        sound.playError();
        this.showToast(
          this.lang === 'uz' ? 'Avval sohilga Port quring!' : 'Build a coastal Port first!',
          '#38bdf8'
        );
      }
      return false;
    }
    if (p.gold < recipe.goldCost || this.oil < recipe.oilCost || this.iron < recipe.ironCost) {
      if (!silent) {
        sound.playError();
        this.showToast(
          this.lang === 'uz' ? 'Resurs yetarli emas (Oltin/Neft/Temir)' : 'Not enough Gold/Oil/Iron',
          '#fb7185'
        );
      }
      return false;
    }
    p.gold -= recipe.goldCost;
    this.oil -= recipe.oilCost;
    this.iron -= recipe.ironCost;
    const duration = calcProductionDuration(unit, p.factories, p.ports);
    this.factoryQueue.push({ unit, progress: 0, duration });
    if (!silent) {
      sound.playBuild();
      this.showToast(
        this.lang === 'uz'
          ? `${recipe.emoji} ${recipe.label.uz} navbatga qo'shildi (${duration}s)`
          : `${recipe.emoji} ${recipe.label.en} queued (${duration}s)`,
        recipe.accent,
        2.0
      );
    }
    this.emitHud(true);
    return true;
  }

  public cancelProductionJob(index: number) {
    if (index < 0 || index >= this.factoryQueue.length) return;
    const [job] = this.factoryQueue.splice(index, 1);
    const p = this.getNationById(this.playerId);
    const recipe = getProductionRecipe(job.unit);
    if (p) p.gold += Math.round(recipe.goldCost * 0.8);
    this.oil = Math.min(9999, this.oil + Math.round(recipe.oilCost * 0.8));
    this.iron = Math.min(9999, this.iron + Math.round(recipe.ironCost * 0.8));
    this.emitHud(true);
  }

  // --- New gameplay systems helpers ---
  public getOwnedMines(ownerId: number): { oil: number; gold: number; iron: number } {
    let oil = 0;
    let gold = 0;
    let iron = 0;
    for (const m of this.resourceNodes) {
      if (this.owners[m.gy * GRID_W + m.gx] === ownerId) {
        if (m.kind === 'oil') oil++;
        else if (m.kind === 'gold') gold++;
        else iron++;
      }
    }
    return { oil, gold, iron };
  }

  private spawnResourceNodes() {
    const kinds: Array<'oil' | 'gold' | 'iron'> = ['oil', 'gold', 'iron'];
    let count = 0;
    for (let tries = 0; tries < 900 && count < 28; tries++) {
      const gx = 10 + ((Math.random() * (GRID_W - 20)) | 0);
      const gy = 10 + ((Math.random() * (GRID_H - 20)) | 0);
      const idx = gy * GRID_W + gx;
      if (!this.mapData.landMask[idx]) continue;
      if (this.resourceNodes.some((n) => Math.hypot(n.gx - gx, n.gy - gy) < 32)) continue;
      this.resourceNodes.push({
        id: this.nextId++,
        kind: kinds[count % 3],
        gx,
        gy,
      });
      count++;
    }
  }

  public hireGeneral(id: GeneralId) {
    const p = this.getNationById(this.playerId);
    const def = GENERALS.find((g) => g.id === id);
    if (!p || !p.alive || !def) return;
    if (this.activeGeneral === id) return;
    if (p.gold < def.cost) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
      return;
    }
    p.gold -= def.cost;
    this.activeGeneral = id;
    sound.playAlly();
    this.showToast(`${def.name[this.lang]}!`, '#facc15', 2.8);
    this.emitHud(true);
  }

  public buyOrEquipCosmetic(id: CosmeticId) {
    const item = COSMETIC_SHOP.find((c) => c.id === id);
    const p = this.getNationById(this.playerId);
    if (!item || !p) return;
    if (!this.unlockedCosmetics.has(id)) {
      if (p.gold < item.cost) {
        sound.playError();
        this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
        return;
      }
      p.gold -= item.cost;
      this.unlockedCosmetics.add(id);
      sound.playBuild();
    }
    if (item.slot === 'hat') {
      this.equippedHat = this.equippedHat === id ? '' : id;
    } else {
      this.equippedAura = this.equippedAura === id ? '' : id;
    }
    this.emitHud(true);
  }

  public resolveCapturedLeader(choice: 'defect' | 'execute') {
    const ev = this.capturedLeader;
    const p = this.getNationById(this.playerId);
    this.capturedLeader = null;
    if (!ev || !p) {
      this.emitHud(true);
      return;
    }
    if (choice === 'defect') {
      p.troops = Math.min(p.maxTroops, p.troops + ev.recruitTroops);
      sound.playAlly();
      this.showToast(`+${formatShort(ev.recruitTroops)} ${UI_TEXT[this.lang].troops}!`, '#4ade80', 3);
      this.pushNews('leader', p, {
        ...p,
        name: ev.leaderName,
        nameUz: ev.leaderName,
        color: '#4ade80',
      });
    } else {
      p.gold += ev.executeGold;
      sound.playCannon();
      this.screenShake = Math.max(this.screenShake, 9);
      this.showToast(`+${formatShort(ev.executeGold)}g!`, '#facc15', 3);
      this.pushNews('leader', p, {
        ...p,
        name: ev.leaderName,
        nameUz: ev.leaderName,
        color: '#fb7185',
      });
    }
    this.emitHud(true);
  }

  public signTruce(targetId: number) {
    const p = this.getNationById(this.playerId);
    const t = this.getNationById(targetId);
    if (!p || !t || !t.alive) return;
    p.atWarWith.delete(t.id);
    t.atWarWith.delete(p.id);
    if (!p.truceWith) p.truceWith = new Map();
    if (!t.truceWith) t.truceWith = new Map();
    p.truceWith.set(t.id, this.gameTime + 45);
    t.truceWith.set(p.id, this.gameTime + 45);
    sound.playAlly();
    this.pushNews('treaty', p, t);
    this.showToast(this.lang === 'uz' ? 'Tinchlik sulhi (45s)!' : 'Peace Truce (45s)!', '#38bdf8');
    this.emitHud(true);
  }

  public signTradePact(targetId: number) {
    const p = this.getNationById(this.playerId);
    const t = this.getNationById(targetId);
    if (!p || !t || !t.alive) return;
    if (!p.tradePactWith) p.tradePactWith = new Map();
    p.tradePactWith.set(t.id, this.gameTime + 75);
    sound.playBuild();
    this.pushNews('trade', p, t);
    this.showToast(this.lang === 'uz' ? 'Savdo bitimi (+90 oltin/s)!' : 'Trade Pact (+90 gold/s)!', '#facc15');
    this.emitHud(true);
  }

  public runPropaganda(targetId: number) {
    const p = this.getNationById(this.playerId);
    const t = this.getNationById(targetId);
    if (!p || !t || !t.alive) return;
    const cost = 8500;
    if (p.gold < cost) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
      return;
    }
    p.gold -= cost;
    t.unrest = (t.unrest || 0) + 45;
    sound.playSabotage();
    if (t.unrest >= 100 && t.tiles > 120) {
      t.unrest = 0;
      this.triggerRebellion(t);
      this.showToast(this.lang === 'uz' ? 'Isyon boshlandi!' : 'Uprising triggered!', '#fb923c', 3);
    } else {
      this.showToast(
        this.lang === 'uz' ? `Propaganda: ${Math.round(t.unrest)}% norozilik` : `Propaganda: ${Math.round(t.unrest)}% unrest`,
        '#c084fc'
      );
    }
    this.emitHud(true);
  }

  public calcPan(worldX: number): number {
    const halfSpan = Math.max(80, GRID_W / Math.max(1, this.camera.zoom * 2));
    return Math.max(-0.85, Math.min(0.85, (worldX - this.camera.cx) / halfSpan));
  }

  public toggleNightMode() {
    this.nightMode = !this.nightMode;
    this.emitHud(true);
  }

  public setCustomMotto(motto: string) {
    this.customMotto = motto.trim().slice(0, 60);
    this.emitHud(true);
  }

  private launchParatrooper(ownerId: number, tx: number, ty: number) {
    const p = this.getNationById(ownerId);
    if (!p) return;
    this.paratroopers.push({
      id: this.nextId++,
      ownerId,
      startX: p.centroidX,
      startY: p.centroidY,
      targetX: tx,
      targetY: ty,
      progress: 0,
      dropped: false,
      chuteLife: 0,
    });
  }

  private executeSpySabotage(attacker: Nation, victim: Nation, gx: number, gy: number) {
    sound.playSabotage();
    const targetBIdx = this.buildings.findIndex(
      (b) => b.ownerId === victim.id && Math.hypot(b.gx - gx, b.gy - gy) < 30
    );
    let loot = 6500;
    if (targetBIdx >= 0) {
      const b = this.buildings[targetBIdx];
      this.buildings.splice(targetBIdx, 1);
      if (b.type === 'city') victim.cities = Math.max(0, victim.cities - 1);
      else if (b.type === 'factory') victim.factories = Math.max(0, victim.factories - 1);
      else if (b.type === 'port') victim.ports = Math.max(0, victim.ports - 1);
      else if (b.type === 'fort') victim.forts = Math.max(0, victim.forts - 1);
      else if (b.type === 'sam') victim.sams = Math.max(0, victim.sams - 1);
      loot += 7500;
      this.explosions.push({
        id: this.nextId++,
        x: b.gx + 0.5,
        y: b.gy + 0.5,
        radius: 2,
        maxRadius: 10,
        life: 0,
        maxLife: 0.9,
        kind: 'bomb',
        color: '#fbbf24',
      });
    }
    attacker.gold += loot;
    victim.unrest = (victim.unrest || 0) + 18;
    this.pushNews('spy', attacker, victim);
    this.showToast(`+${formatShort(loot)}g (${this.lang === 'uz' ? 'Diversiya!' : 'Sabotage!'})`, '#fbbf24');
  }

  private placeBridge(ownerId: number, gx: number, gy: number) {
    const hLand =
      (gx > 2 && this.mapData.landMask[gy * GRID_W + gx - 2]) ||
      (gx < GRID_W - 3 && this.mapData.landMask[gy * GRID_W + gx + 2]);
    this.bridges.push({
      id: this.nextId++,
      ownerId,
      gx,
      gy,
      horizontal: Boolean(hLand),
    });
    // Turn a short strip into passable land bridge for units/armies
    for (let d = -2; d <= 2; d++) {
      const nx = hLand ? gx + d : gx;
      const ny = hLand ? gy : gy + d;
      if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
        const idx = ny * GRID_W + nx;
        if (!this.mapData.landMask[idx]) {
          this.mapData.landMask[idx] = 1;
          this.transferTile(idx, ownerId, this.owners[idx]);
        }
      }
    }
    this.flushDirtyTiles();
  }

  private updateMarchingArmies(dt: number) {
    const alive: MarchingArmy[] = [];
    for (const army of this.marchingArmies) {
      const owner = this.getNationById(army.ownerId);
      if (!owner || !owner.alive || army.points.length < 2) continue;

      army.progress += dt * 0.22;
      const fIdx = Math.min(army.points.length - 1.001, army.progress * (army.points.length - 1));
      const i0 = Math.floor(fIdx);
      const frac = fIdx - i0;
      const p0 = army.points[i0];
      const p1 = army.points[Math.min(army.points.length - 1, i0 + 1)];
      army.x = p0.x + (p1.x - p0.x) * frac;
      army.y = p0.y + (p1.y - p0.y) * frac;
      army.angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);

      // Capture land along the curved pincer route!
      const cx = Math.floor(army.x);
      const cy = Math.floor(army.y);
      const rad = 3;
      let hitEnemy = false;
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (dx * dx + dy * dy > rad * rad) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
          const idx = ny * GRID_W + nx;
          if (!this.mapData.landMask[idx]) continue;
          const old = this.owners[idx];
          if (old !== owner.id && !owner.allies.has(old)) {
            this.transferTile(idx, owner.id, old);
            if (old > 0) hitEnemy = true;
          }
        }
      }
      if (hitEnemy && Math.random() < 0.25) {
        sound.playSwordClash();
        this.clashMarkers.push({ x: army.x, y: army.y, life: 0, maxLife: 1.4 });
      }
      if (army.progress < 1) {
        alive.push(army);
      } else {
        // Close the ring flourish at tip
        sound.playSwordClash();
        this.clashMarkers.push({ x: army.x, y: army.y, life: 0, maxLife: 2.0 });
        this.arrows = this.arrows.filter((a) => a.label !== army.label);
      }
    }
    this.marchingArmies = alive;
    this.clashMarkers = this.clashMarkers
      .map((m) => ({ ...m, life: m.life + dt }))
      .filter((m) => m.life < m.maxLife);
  }

  private updateParatroopers(dt: number) {
    const alive: ParatrooperDrop[] = [];
    for (const drop of this.paratroopers) {
      if (!drop.dropped) {
        drop.progress += dt * 0.48;
        if (drop.progress >= 1) {
          drop.dropped = true;
          drop.chuteLife = 2.6;
          sound.playCannon();
          const cx = Math.floor(drop.targetX);
          const cy = Math.floor(drop.targetY);
          const r = 6;
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              if (dx * dx + dy * dy > r * r) continue;
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
              const idx = ny * GRID_W + nx;
              if (this.mapData.landMask[idx]) {
                const old = this.owners[idx];
                if (old !== drop.ownerId) this.transferTile(idx, drop.ownerId, old);
              }
            }
          }
          this.flushDirtyTiles();
        }
        alive.push(drop);
      } else {
        drop.chuteLife -= dt;
        if (drop.chuteLife > 0) alive.push(drop);
      }
    }
    this.paratroopers = alive;
  }

  private updateTrains(dt: number) {
    this.trainRefreshTimer -= dt;
    if (this.trainRefreshTimer <= 0) {
      this.trainRefreshTimer = 3.5;
      const p = this.getNationById(this.playerId);
      if (p) {
        const hubs = this.buildings.filter((b) => b.ownerId === p.id && (b.type === 'city' || b.type === 'factory'));
        const desired = Math.min(4, Math.max(0, hubs.length - 1));
        while (this.trains.length < desired) {
          const i = this.trains.length;
          const a = hubs[i];
          const b = hubs[(i + 1) % hubs.length];
          if (a && b && Math.hypot(a.gx - b.gx, a.gy - b.gy) < 120) {
            this.trains.push({
              id: this.nextId++,
              ownerId: p.id,
              ax: a.gx + 0.5,
              ay: a.gy + 0.5,
              bx: b.gx + 0.5,
              by: b.gy + 0.5,
              t: Math.random(),
              dir: 1,
            });
          } else {
            break;
          }
        }
      }
    }
    for (const tr of this.trains) {
      tr.t += dt * 0.22 * tr.dir;
      if (tr.t >= 1) {
        tr.t = 1;
        tr.dir = -1;
      } else if (tr.t <= 0) {
        tr.t = 0;
        tr.dir = 1;
      }
    }
  }

  private updateShellTracers(dt: number) {
    this.shellTracers = this.shellTracers
      .map((s) => ({ ...s, life: s.life + dt }))
      .filter((s) => s.life < s.maxLife);
  }

  private triggerRebellion(target: Nation) {
    // Pick an edge tile away from capital to spark an uprising
    let rx = Math.floor(target.centroidX);
    let ry = Math.floor(target.centroidY);
    for (let i = 0; i < 60; i++) {
      const tx = Math.max(0, Math.min(GRID_W - 1, Math.floor(target.centroidX + (Math.random() - 0.5) * 44)));
      const ty = Math.max(0, Math.min(GRID_H - 1, Math.floor(target.centroidY + (Math.random() - 0.5) * 34)));
      if (this.owners[ty * GRID_W + tx] === target.id) {
        rx = tx;
        ry = ty;
        break;
      }
    }
    const rId = this.nations.length + 1;
    const rIso = `REBEL_${rId}`;
    registerCustomFlag(rIso, {
      name: this.lang === 'uz' ? "Qo'zg'olon" : 'Rebels',
      primaryColor: '#7f1d1d',
      secondaryColor: '#f59e0b',
      accentColor: '#fef08a',
      pattern: 'star',
    });
    const rebel: Nation = {
      id: rId,
      iso: rIso,
      name: 'Free Rebels',
      nameUz: "Partizanlar",
      color: '#dc2626',
      rgb: [220, 38, 38],
      borderRgb: [127, 29, 29],
      tiles: 0,
      initialTiles: 1,
      troops: Math.max(12000, Math.round(target.troops * 0.2)),
      maxTroops: 35000,
      troopRate: 280,
      gold: 12000,
      goldRate: 120,
      alive: true,
      isPlayer: false,
      centroidX: rx + 0.5,
      centroidY: ry + 0.5,
      sumX: 0,
      sumY: 0,
      cities: 1,
      factories: 0,
      ports: 0,
      forts: 0,
      sams: 0,
      shieldTimer: 0,
      mood: 'angry',
      moodTimer: 4,
      aggression: 0.75,
      lastAiTick: 3,
      atWarWith: new Map([[target.id, this.gameTime + 40]]),
      allies: new Map(),
      troopsOnFronts: 0,
      conqueredCount: 0,
      coastalCount: 0,
      isRebel: true,
      capitalX: rx + 0.5,
      capitalY: ry + 0.5,
      capitalName: this.lang === 'uz' ? 'Isyonchi' : 'Rebel',
      capitalAlive: true,
    };
    this.nations.push(rebel);
    for (let dy = -6; dy <= 6; dy++) {
      for (let dx = -6; dx <= 6; dx++) {
        if (dx * dx + dy * dy > 36) continue;
        const nx = rx + dx;
        const ny = ry + dy;
        if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
        const idx = ny * GRID_W + nx;
        if (this.owners[idx] === target.id) {
          this.transferTile(idx, rId, target.id);
        }
      }
    }
    this.pushNews('rebel', rebel, target);
    this.addReaction(rebel, 'attack', 1);
    this.flushDirtyTiles();
  }

  // --- G6 Building Level Upgrade (Lv 1 -> Lv 3) ---
  public upgradeBuilding(b: BuildingInstance) {
    const p = this.getNationById(this.playerId);
    if (!p || b.ownerId !== p.id) return;
    const curLvl = b.level ?? 1;
    if (curLvl >= 3) return;
    const cost = curLvl === 1 ? 11000 : 22000;
    if (p.gold < cost) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
      return;
    }
    p.gold -= cost;
    b.level = (curLvl + 1) as 2 | 3;
    if (b.type === 'city') p.cities += 1;
    else if (b.type === 'factory') p.factories += 1;
    else if (b.type === 'port') p.ports += 1;
    else if (b.type === 'fort') p.forts += 1;
    else if (b.type === 'sam') p.sams += 1;
    p.maxTroops = this.calcMaxTroops(p);
    sound.playBuild();
    this.showToast(`${UI_TEXT[this.lang].upgradeToast}${b.level}!`, '#fde047', 2.2);
    this.emitHud(true);
  }

  // --- #1 Vassal / Puppet State ---
  public makeVassal(targetId: number) {
    const p = this.getNationById(this.playerId);
    const t = this.getNationById(targetId);
    if (!p || !t || !p.alive || !t.alive || t.isPlayer) return;
    if (t.vassalOf === p.id) {
      this.showToast(this.lang === 'uz' ? 'Allaqachon vassalingiz!' : 'Already your vassal!', '#38bdf8', 2);
      return;
    }
    const cost = 12000;
    if (p.gold < cost) {
      sound.playError();
      this.showToast(UI_TEXT[this.lang].notEnoughGold, '#fb7185');
      return;
    }
    if (t.troops > p.troops * 0.95 && t.tiles > p.tiles * 0.8) {
      sound.playError();
      this.showToast(
        this.lang === 'uz' ? 'Bu davlat juda kuchli — avval zaiflashtiring!' : 'Too strong! Weaken them first!',
        '#fb923c',
        2.5
      );
      return;
    }
    p.gold -= cost;
    t.vassalOf = p.id;
    p.allies.set(t.id, this.gameTime + 600);
    t.allies.set(p.id, this.gameTime + 600);
    p.atWarWith.delete(t.id);
    t.atWarWith.delete(p.id);
    sound.playBuild();
    this.pushNews('treaty', p, t);
    this.showToast(
      this.lang === 'uz' ? `${t.nameUz} sizga vassal bo'ldi!` : `${t.name} is now your vassal!`,
      '#4ade80',
      3
    );
    this.emitHud(true);
  }

  // --- #2 Ultimatum ("Yer ber yoki urush!") ---
  public sendUltimatum(targetId: number) {
    const p = this.getNationById(this.playerId);
    const t = this.getNationById(targetId);
    if (!p || !t || !p.alive || !t.alive || t.isPlayer) return;
    const ratio = p.troops / Math.max(1, t.troops);
    if (ratio >= 1.35) {
      // Weak target yields peacefully: concede border tiles + gold!
      let stolen = 0;
      for (let i = 0; i < GRID_W * GRID_H && stolen < 32; i++) {
        if (this.owners[i] !== t.id) continue;
        const x = i % GRID_W;
        const y = (i / GRID_W) | 0;
        const touchesPlayer =
          (x > 0 && this.owners[i - 1] === p.id) ||
          (x + 1 < GRID_W && this.owners[i + 1] === p.id) ||
          (y > 0 && this.owners[i - GRID_W] === p.id) ||
          (y + 1 < GRID_H && this.owners[i + GRID_W] === p.id);
        if (touchesPlayer) {
          this.transferTile(i, p.id, t.id);
          stolen++;
        }
      }
      const tribute = Math.min(Math.round(t.gold * 0.4), 9500);
      t.gold -= tribute;
      p.gold += tribute;
      this.flushDirtyTiles();
      sound.playVictory();
      this.showToast(
        this.lang === 'uz'
          ? `${t.nameUz} ultimatumni qabul qildi! +${tribute} oltin`
          : `${t.name} accepted ultimatum! +${tribute} gold`,
        '#4ade80',
        3
      );
      this.pushNews('treaty', p, t);
    } else {
      // Strong target refuses and declares war
      p.allies.delete(t.id);
      t.allies.delete(p.id);
      this.launchAttack(t.id, p.id, 0.35);
      sound.playError();
      this.showToast(
        this.lang === 'uz' ? `${t.nameUz} rad etdi va urush ochdi!` : `${t.name} refused and attacked!`,
        '#fb7185',
        3
      );
    }
    this.emitHud(true);
  }

  // --- #5 Naval Blockade detection ---
  private updateBlockades() {
    this.blockadedPorts.clear();
    for (const b of this.buildings) {
      if (b.type !== 'port') continue;
      const enemyNear = this.boats.some(
        (ship) =>
          (ship.kind === 'warship' || ship.kind === 'submarine') &&
          ship.ownerId !== b.ownerId &&
          Math.hypot(ship.x - b.gx, ship.y - b.gy) <= 18
      );
      if (enemyNear) this.blockadedPorts.add(b.id);
    }
  }

  // --- #7 Auto-General AI Assistant ---
  public toggleAutoGeneral() {
    this.autoGeneralOn = !this.autoGeneralOn;
    this.showToast(
      this.autoGeneralOn
        ? this.lang === 'uz'
          ? 'Avto General yoqildi!'
          : 'Auto General ON!'
        : this.lang === 'uz'
          ? "Avto General o'chirildi"
          : 'Auto General OFF',
      this.autoGeneralOn ? '#4ade80' : '#94a3b8',
      2.2
    );
    this.emitHud(true);
  }

  private runAutoGeneralAi() {
    const p = this.getNationById(this.playerId);
    if (!p || !p.alive || p.troops < p.maxTroops * 0.38) return;
    // Find weakest adjacent non-ally, non-truce neighbor
    const adjIds = new Set<number>();
    for (let i = 0; i < GRID_W * GRID_H; i += 2) {
      if (this.owners[i] !== p.id) continue;
      const x = i % GRID_W;
      const y = (i / GRID_W) | 0;
      const neighbors = [
        x > 0 ? this.owners[i - 1] : 0,
        x + 1 < GRID_W ? this.owners[i + 1] : 0,
        y > 0 ? this.owners[i - GRID_W] : 0,
        y + 1 < GRID_H ? this.owners[i + GRID_W] : 0,
      ];
      for (const nid of neighbors) {
        if (nid > 0 && nid !== p.id) adjIds.add(nid);
      }
    }
    let bestTarget: Nation | null = null;
    for (const id of adjIds) {
      const n = this.getNationById(id);
      if (!n || !n.alive || p.allies.has(id) || p.truceWith?.has(id) || n.vassalOf === p.id) continue;
      if (n.troops < p.troops * 0.68 && (!bestTarget || n.troops < bestTarget.troops)) {
        bestTarget = n;
      }
    }
    if (bestTarget) {
      this.launchAttack(p.id, bestTarget.id, 0.32);
    }
  }

  // --- #6 Save / Load Campaign (localStorage) ---
  public hasSavedCampaign(): boolean {
    try {
      return Boolean(localStorage.getItem('wb_conquest_save_v1'));
    } catch {
      return false;
    }
  }

  public saveCampaign() {
    try {
      const payload = {
        v: 1,
        mapId: this.mapId,
        mode: this.mode,
        scenario: this.scenario,
        difficulty: this.difficulty,
        playerName: this.playerName,
        playerId: this.playerId,
        gameTime: this.gameTime,
        owners: Array.from(this.owners),
        buildings: this.buildings,
        tech: this.tech,
        activeGeneral: this.activeGeneral,
        customMotto: this.customMotto,
        equippedHat: this.equippedHat,
        equippedAura: this.equippedAura,
        unlockedCosmetics: Array.from(this.unlockedCosmetics),
        nations: this.nations.map((n) => ({
          id: n.id,
          troops: n.troops,
          gold: n.gold,
          alive: n.alive,
          cities: n.cities,
          factories: n.factories,
          ports: n.ports,
          forts: n.forts,
          sams: n.sams,
          vassalOf: n.vassalOf,
        })),
      };
      localStorage.setItem('wb_conquest_save_v1', JSON.stringify(payload));
      sound.playBuild();
      this.showToast(UI_TEXT[this.lang].savedToast, '#4ade80', 2.4);
      this.emitHud(true);
    } catch {
      this.showToast('Save error', '#fb7185', 2);
    }
  }

  public loadCampaign() {
    try {
      const raw = localStorage.getItem('wb_conquest_save_v1');
      if (!raw) return;
      const d = JSON.parse(raw) as {
        mapId: MapPresetId;
        mode: GameMode;
        scenario: ScenarioId;
        difficulty: Difficulty;
        playerName: string;
        playerId: number;
        gameTime: number;
        owners: number[];
        buildings: BuildingInstance[];
        tech: TechState;
        activeGeneral: GeneralId | null;
        customMotto: string;
        equippedHat: string;
        equippedAura: string;
        unlockedCosmetics: string[];
        nations: Array<{
          id: number;
          troops: number;
          gold: number;
          alive: boolean;
          cities: number;
          factories: number;
          ports: number;
          forts: number;
          sams: number;
          vassalOf?: number;
        }>;
      };
      this.mode = d.mode || 'classic';
      this.scenario = d.scenario || 'modern';
      this.resetWorld(
        this.nations.find((n) => n.id === d.playerId)?.iso || '860',
        d.difficulty || 'normal',
        d.playerName || 'Commander',
        false,
        d.mapId || 'world'
      );
      this.playerId = d.playerId;
      this.gameTime = d.gameTime || 0;
      if (d.owners?.length === GRID_W * GRID_H) {
        this.owners = new Uint16Array(d.owners);
      }
      for (const n of this.nations) {
        n.tiles = 0;
        n.sumX = 0;
        n.sumY = 0;
        n.isPlayer = n.id === this.playerId;
      }
      for (let i = 0; i < GRID_W * GRID_H; i++) {
        const oid = this.owners[i];
        if (oid > 0 && oid <= this.nations.length) {
          const n = this.nations[oid - 1];
          n.tiles++;
          n.sumX += i % GRID_W;
          n.sumY += (i / GRID_W) | 0;
        }
      }
      for (const sn of d.nations || []) {
        const n = this.getNationById(sn.id);
        if (!n) continue;
        n.troops = sn.troops;
        n.gold = sn.gold;
        n.alive = sn.alive && n.tiles > 0;
        n.cities = sn.cities;
        n.factories = sn.factories;
        n.ports = sn.ports;
        n.forts = sn.forts;
        n.sams = sn.sams;
        n.vassalOf = sn.vassalOf;
        if (n.tiles > 0) {
          n.centroidX = n.sumX / n.tiles + 0.5;
          n.centroidY = n.sumY / n.tiles + 0.5;
        }
      }
      this.buildings = d.buildings || [];
      this.tech = d.tech || this.tech;
      this.activeGeneral = d.activeGeneral || null;
      this.customMotto = d.customMotto || '';
      this.equippedHat = d.equippedHat || '';
      this.equippedAura = d.equippedAura || '';
      this.unlockedCosmetics = new Set(d.unlockedCosmetics || ['doppi']);
      this.repaintFullMap();
      sound.playVictory();
      this.showToast(UI_TEXT[this.lang].loadedToast, '#38bdf8', 2.4);
      this.emitHud(true);
    } catch {
      this.showToast('Load error', '#fb7185', 2);
    }
  }
}

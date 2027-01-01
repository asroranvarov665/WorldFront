import { feature } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';
import { getCountryMeta } from './countryMeta';
import { MAP_PRESETS, MapPresetId, Nation } from './types';

export const GRID_W = 640;
export const GRID_H = 320;

type Ring = Array<[number, number]>;
type PolyRings = Ring[];

interface GeoFeature {
  type: 'Feature';
  id?: string | number;
  properties?: { name?: string };
  geometry:
    | { type: 'Polygon'; coordinates: number[][][] }
    | { type: 'MultiPolygon'; coordinates: number[][][][] }
    | null;
}

function makeProjector(lonMin: number, lonMax: number, latMin: number, latMax: number) {
  const radMin = (latMin * Math.PI) / 180;
  const radMax = (latMax * Math.PI) / 180;
  const miller = (r: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * r));
  const mMin = miller(radMin);
  const mMax = miller(radMax);
  const mSpan = mMax - mMin;
  const lonSpan = lonMax - lonMin;

  return (lon: number, lat: number): [number, number] => {
    const clampedLat = Math.max(-85, Math.min(85, lat));
    const radLat = (clampedLat * Math.PI) / 180;
    const yNorm = (mMax - miller(radLat)) / mSpan;
    const xNorm = (lon - lonMin) / lonSpan;
    return [xNorm * GRID_W, yNorm * GRID_H];
  };
}

function unwrapRing(ring: Ring, anchorLon: number): Ring {
  if (ring.length === 0) return ring;
  const out: Ring = [];
  let prev = anchorLon;
  for (let i = 0; i < ring.length; i++) {
    let lon = ring[i][0];
    const lat = ring[i][1];
    while (lon - prev > 180) lon -= 360;
    while (lon - prev < -180) lon += 360;
    out.push([lon, lat]);
    prev = lon;
  }
  return out;
}

function rasterizePolygon(
  grid: Uint16Array,
  nationId: number,
  rings: PolyRings,
  project: (lon: number, lat: number) => [number, number],
  isGlobalWrap: boolean,
  regionCenterLon: number
) {
  if (rings.length === 0 || rings[0].length < 3) return;

  // Unwrap every ring continuously relative to the outer ring's first vertex
  // so antimeridian-crossing countries (Russia, Fiji) never leave open edges
  // that invert even-odd scanlines across the globe.
  const unwrappedRings: Ring[] = rings.map((ring) => unwrapRing(ring, rings[0][0][0]));

  // Find horizontal bounding range of the unwrapped polygon
  let polyMinLon = Infinity;
  let polyMaxLon = -Infinity;
  for (const ring of unwrappedRings) {
    for (let i = 0; i < ring.length; i++) {
      const lon = ring[i][0];
      if (lon < polyMinLon) polyMinLon = lon;
      if (lon > polyMaxLon) polyMaxLon = lon;
    }
  }

  // Decide which ±360° longitudinal shifts can intersect the visible map
  const shifts: number[] = [];
  if (isGlobalWrap) {
    for (const shift of [-360, 0, 360]) {
      if (polyMaxLon + shift >= -185 && polyMinLon + shift <= 185) {
        shifts.push(shift);
      }
    }
    if (shifts.length === 0) shifts.push(0);
  } else {
    const polyMid = (polyMinLon + polyMaxLon) * 0.5;
    let bestShift = 0;
    let bestDist = Math.abs(polyMid - regionCenterLon);
    for (const shift of [-360, 360]) {
      const d = Math.abs(polyMid + shift - regionCenterLon);
      if (d < bestDist) {
        bestDist = d;
        bestShift = shift;
      }
    }
    shifts.push(bestShift);
  }

  for (const shift of shifts) {
    let minY = GRID_H;
    let maxY = 0;
    let minX = GRID_W;
    let maxX = 0;

    const projRings: Array<Array<[number, number]>> = unwrappedRings.map((ring) => {
      const out: Array<[number, number]> = [];
      for (let i = 0; i < ring.length; i++) {
        const [px, py] = project(ring[i][0] + shift, ring[i][1]);
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        out.push([px, py]);
      }
      return out;
    });

    if (maxX < 0 || minX >= GRID_W || maxY < 0 || minY >= GRID_H) continue;

    const yStart = Math.max(0, Math.floor(minY));
    const yEnd = Math.min(GRID_H - 1, Math.ceil(maxY));

    for (let y = yStart; y <= yEnd; y++) {
      const scanY = y + 0.5;
      const xs: number[] = [];

      for (let r = 0; r < projRings.length; r++) {
        const ring = projRings[r];
        const len = ring.length;
        for (let i = 0, j = len - 1; i < len; j = i++) {
          const x1 = ring[i][0];
          const y1 = ring[i][1];
          const x2 = ring[j][0];
          const y2 = ring[j][1];
          if ((y1 <= scanY && y2 > scanY) || (y2 <= scanY && y1 > scanY)) {
            const t = (scanY - y1) / (y2 - y1);
            xs.push(x1 + t * (x2 - x1));
          }
        }
      }

      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      const rowOff = y * GRID_W;
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const rawStart = xs[k];
        const rawEnd = xs[k + 1];
        if (rawEnd < 0 || rawStart >= GRID_W) continue;
        const xStart = Math.max(0, Math.floor(rawStart + 0.5));
        const xEnd = Math.min(GRID_W - 1, Math.floor(rawEnd - 0.5));
        for (let x = xStart; x <= xEnd; x++) {
          grid[rowOff + x] = nationId;
        }
      }
    }
  }
}

export interface WorldMapData {
  id: MapPresetId;
  width: number;
  height: number;
  initialOwners: Uint16Array;
  landMask: Uint8Array;
  coastMask: Uint8Array;
  oceanDepth: Uint8Array; // 0 = land, 1..6 = distance from nearest land
  landDepth: Uint8Array; // 0 = water, 1..5 = distance inland for 3D-ish bevel relief
  biomeMask: Uint8Array; // 0 = plains, 1 = desert, 2 = forest, 3 = mountain, 4 = tundra
  totalLandTiles: number;
  nations: Nation[];
}

const SKIP_ISOS = new Set(['010', '260']);
const mapCache = new Map<MapPresetId, WorldMapData>();

function computeDistanceFields(landMask: Uint8Array): { oceanDepth: Uint8Array; landDepth: Uint8Array } {
  const n = GRID_W * GRID_H;
  const oceanDepth = new Uint8Array(n);
  const landDepth = new Uint8Array(n);

  oceanDepth.fill(7);
  landDepth.fill(6);

  // Initialize boundary values
  for (let y = 0; y < GRID_H; y++) {
    const off = y * GRID_W;
    for (let x = 0; x < GRID_W; x++) {
      const idx = off + x;
      if (landMask[idx]) {
        oceanDepth[idx] = 0;
        const adjWater =
          (x > 0 && !landMask[idx - 1]) ||
          (x + 1 < GRID_W && !landMask[idx + 1]) ||
          (y > 0 && !landMask[idx - GRID_W]) ||
          (y + 1 < GRID_H && !landMask[idx + GRID_W]);
        if (adjWater) landDepth[idx] = 1;
      } else {
        landDepth[idx] = 0;
        const adjLand =
          (x > 0 && landMask[idx - 1]) ||
          (x + 1 < GRID_W && landMask[idx + 1]) ||
          (y > 0 && landMask[idx - GRID_W]) ||
          (y + 1 < GRID_H && landMask[idx + GRID_W]);
        if (adjLand) oceanDepth[idx] = 1;
      }
    }
  }

  // Two fast chamfer passes forward & backward
  for (let y = 0; y < GRID_H; y++) {
    const off = y * GRID_W;
    for (let x = 0; x < GRID_W; x++) {
      const idx = off + x;
      if (oceanDepth[idx] > 1) {
        let best = oceanDepth[idx];
        if (x > 0 && oceanDepth[idx - 1] + 1 < best) best = oceanDepth[idx - 1] + 1;
        if (y > 0 && oceanDepth[idx - GRID_W] + 1 < best) best = oceanDepth[idx - GRID_W] + 1;
        oceanDepth[idx] = best;
      }
      if (landDepth[idx] > 1) {
        let best = landDepth[idx];
        if (x > 0 && landDepth[idx - 1] + 1 < best) best = landDepth[idx - 1] + 1;
        if (y > 0 && landDepth[idx - GRID_W] + 1 < best) best = landDepth[idx - GRID_W] + 1;
        landDepth[idx] = best;
      }
    }
  }

  for (let y = GRID_H - 1; y >= 0; y--) {
    const off = y * GRID_W;
    for (let x = GRID_W - 1; x >= 0; x--) {
      const idx = off + x;
      if (oceanDepth[idx] > 1) {
        let best = oceanDepth[idx];
        if (x + 1 < GRID_W && oceanDepth[idx + 1] + 1 < best) best = oceanDepth[idx + 1] + 1;
        if (y + 1 < GRID_H && oceanDepth[idx + GRID_W] + 1 < best) best = oceanDepth[idx + GRID_W] + 1;
        oceanDepth[idx] = best;
      }
      if (landDepth[idx] > 1) {
        let best = landDepth[idx];
        if (x + 1 < GRID_W && landDepth[idx + 1] + 1 < best) best = landDepth[idx + 1] + 1;
        if (y + 1 < GRID_H && landDepth[idx + GRID_W] + 1 < best) best = landDepth[idx + GRID_W] + 1;
        landDepth[idx] = best;
      }
    }
  }

  return { oceanDepth, landDepth };
}

function buildMap(presetId: MapPresetId): WorldMapData {
  const preset = MAP_PRESETS.find((p) => p.id === presetId) || MAP_PRESETS[0];
  const project = makeProjector(preset.lonMin, preset.lonMax, preset.latMin, preset.latMax);
  const isGlobalWrap = presetId === 'world';
  const regionCenterLon = (preset.lonMin + preset.lonMax) * 0.5;

  const topo = worldData as unknown as {
    type: 'Topology';
    objects: { countries: { type: 'GeometryCollection'; geometries: unknown[] } };
  };
  const collection = feature(topo as never, topo.objects.countries as never) as unknown as {
    type: 'FeatureCollection';
    features: GeoFeature[];
  };

  const initialOwners = new Uint16Array(GRID_W * GRID_H);
  const landMask = new Uint8Array(GRID_W * GRID_H);
  const coastMask = new Uint8Array(GRID_W * GRID_H);

  const rawList: Array<{ iso: string; name: string; polys: PolyRings[] }> = [];
  for (const f of collection.features) {
    if (!f.geometry) continue;
    const iso = String(f.id ?? '').padStart(3, '0');
    if (SKIP_ISOS.has(iso)) continue;
    const name = (f.properties?.name || `Nation ${iso}`)
      .replace('United States of America', 'United States')
      .replace('Dem. Rep. Congo', 'DR Congo')
      .replace('Central African Rep.', 'Central Africa')
      .replace('Dominican Rep.', 'Dominican Rep')
      .replace('Bosnia and Herz.', 'Bosnia')
      .replace('Eq. Guinea', 'Eq Guinea')
      .replace('W. Sahara', 'W Sahara')
      .replace('S. Sudan', 'South Sudan');
    const polys: PolyRings[] =
      f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates as PolyRings]
        : (f.geometry.coordinates as PolyRings[]);
    rawList.push({ iso, name, polys });
  }

  const tempCounts = new Int32Array(rawList.length + 1);
  for (let i = 0; i < rawList.length; i++) {
    const id = i + 1;
    for (const poly of rawList[i].polys) {
      rasterizePolygon(initialOwners, id, poly, project, isGlobalWrap, regionCenterLon);
    }
  }
  for (let i = 0; i < initialOwners.length; i++) {
    const o = initialOwners[i];
    if (o > 0) tempCounts[o]++;
  }

  const minTiles = presetId === 'world' ? 2 : 16;
  const remap = new Uint16Array(rawList.length + 1);
  const nations: Nation[] = [];

  for (let i = 0; i < rawList.length; i++) {
    const rawId = i + 1;
    if (tempCounts[rawId] < minTiles) continue;
    const info = rawList[i];
    const meta = getCountryMeta(info.iso, info.name);
    const newId = nations.length + 1;
    remap[rawId] = newId;
    nations.push({
      id: newId,
      iso: info.iso,
      name: info.name,
      nameUz: meta.nameUz,
      color: meta.color,
      rgb: meta.rgb,
      borderRgb: meta.borderRgb,
      tiles: 0,
      initialTiles: 0,
      troops: 0,
      maxTroops: 0,
      troopRate: 0,
      gold: 0,
      goldRate: 0,
      alive: true,
      isPlayer: false,
      centroidX: 0,
      centroidY: 0,
      sumX: 0,
      sumY: 0,
      cities: 0,
      factories: 0,
      ports: 0,
      forts: 0,
      sams: 0,
      shieldTimer: 0,
      mood: 'neutral',
      moodTimer: 0,
      aggression: 0.4 + Math.random() * 0.55,
      lastAiTick: Math.random() * 1.4,
      atWarWith: new Map(),
      allies: new Map(),
      troopsOnFronts: 0,
      conqueredCount: 0,
      coastalCount: 0,
    });
  }

  let totalLandTiles = 0;
  for (let i = 0; i < initialOwners.length; i++) {
    const oldId = initialOwners[i];
    if (oldId === 0) continue;
    const newId = remap[oldId];
    if (newId === 0) {
      // Keep tiny clipped land as neutral land on regional maps instead of turning into water holes
      initialOwners[i] = 0;
      if (presetId !== 'world') {
        landMask[i] = 1;
        totalLandTiles++;
      }
      continue;
    }
    initialOwners[i] = newId;
    landMask[i] = 1;
    totalLandTiles++;
    const x = i % GRID_W;
    const y = (i / GRID_W) | 0;
    const n = nations[newId - 1];
    n.tiles++;
    n.initialTiles++;
    n.sumX += x;
    n.sumY += y;
  }

  for (let y = 0; y < GRID_H; y++) {
    const off = y * GRID_W;
    for (let x = 0; x < GRID_W; x++) {
      const idx = off + x;
      if (!landMask[idx]) continue;
      const isCoast =
        (x > 0 && !landMask[idx - 1]) ||
        (x + 1 < GRID_W && !landMask[idx + 1]) ||
        (y > 0 && !landMask[idx - GRID_W]) ||
        (y + 1 < GRID_H && !landMask[idx + GRID_W]);
      if (isCoast) {
        coastMask[idx] = 1;
        const ownerIdx = initialOwners[idx];
        if (ownerIdx > 0) nations[ownerIdx - 1].coastalCount++;
      }
    }
  }

  for (const n of nations) {
    if (n.tiles > 0) {
      n.centroidX = n.sumX / n.tiles + 0.5;
      n.centroidY = n.sumY / n.tiles + 0.5;
    }
  }

  const { oceanDepth, landDepth } = computeDistanceFields(landMask);
  const biomeMask = new Uint8Array(GRID_W * GRID_H);
  for (let y = 0; y < GRID_H; y++) {
    const latNorm = y / GRID_H; // 0 = north pole, 1 = south pole
    const off = y * GRID_W;
    for (let x = 0; x < GRID_W; x++) {
      const idx = off + x;
      if (!landMask[idx]) continue;
      // Smooth pseudo-organic noise without allocating heavy buffers
      const n1 = Math.sin(x * 0.085 + y * 0.06) * Math.cos(y * 0.11 - x * 0.045);
      const n2 = Math.sin(x * 0.21 - y * 0.17) * 0.5;
      const elevation = n1 + n2 + Math.min(4, landDepth[idx]) * 0.18;
      if (latNorm < 0.16 || latNorm > 0.87) {
        biomeMask[idx] = 4; // Tundra / snow
      } else if (elevation > 1.25 && landDepth[idx] >= 2) {
        biomeMask[idx] = 3; // Mountain ridge
      } else if (
        presetId === 'world' &&
        ((latNorm > 0.27 && latNorm < 0.44 && x > GRID_W * 0.42 && x < GRID_W * 0.72) ||
          (latNorm > 0.61 && latNorm < 0.76 && x > GRID_W * 0.72 && x < GRID_W * 0.9))
      ) {
        biomeMask[idx] = elevation > 0.4 ? 1 : 0; // Desert belt (Sahara/Arabia/Central Asia/Australia)
      } else if (n1 > 0.18) {
        biomeMask[idx] = 2; // Forest
      } else {
        biomeMask[idx] = 0; // Plains
      }
    }
  }

  return {
    id: presetId,
    width: GRID_W,
    height: GRID_H,
    initialOwners,
    landMask,
    coastMask,
    oceanDepth,
    landDepth,
    biomeMask,
    totalLandTiles,
    nations,
  };
}

export function getWorldMap(presetId: MapPresetId = 'world'): WorldMapData {
  let cached = mapCache.get(presetId);
  if (!cached) {
    cached = buildMap(presetId);
    mapCache.set(presetId, cached);
  }
  return cached;
}

export function cloneMapData(base: WorldMapData): WorldMapData {
  return {
    ...base,
    initialOwners: new Uint16Array(base.initialOwners),
    landMask: new Uint8Array(base.landMask),
    coastMask: new Uint8Array(base.coastMask),
    oceanDepth: new Uint8Array(base.oceanDepth),
    landDepth: new Uint8Array(base.landDepth),
    biomeMask: new Uint8Array(base.biomeMask),
  };
}

export function cloneFreshNations(base: WorldMapData): Nation[] {
  return base.nations.map((n) => ({
    ...n,
    rgb: [...n.rgb] as [number, number, number],
    borderRgb: [...n.borderRgb] as [number, number, number],
    tiles: n.initialTiles,
    troops: 0,
    maxTroops: 0,
    troopRate: 0,
    gold: 0,
    goldRate: 0,
    alive: true,
    isPlayer: false,
    centroidX: n.sumX / Math.max(1, n.initialTiles) + 0.5,
    centroidY: n.sumY / Math.max(1, n.initialTiles) + 0.5,
    cities: 0,
    factories: 0,
    ports: 0,
    forts: 0,
    sams: 0,
    shieldTimer: 0,
    mood: 'neutral',
    moodTimer: 0,
    aggression: 0.35 + Math.random() * 0.6,
    lastAiTick: Math.random() * 1.4,
    atWarWith: new Map(),
    allies: new Map(),
    troopsOnFronts: 0,
    conqueredCount: 0,
  }));
}

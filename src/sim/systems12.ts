import {
  BANKRUPTCY_DAYS,
  BROCHURE_COST,
  BROCHURE_TOURISM_BONUS,
  BROCHURE_UNLOCK_POSTCARDS,
  CAMPAIGN_MIN_FACILITIES,
  ELECTION_CAMPAIGN_WINDOW_DAYS,
  ELECTION_INTERVAL_DAYS,
  FIREWORKS_HELI_BOOST,
  HELI_FLIGHT_COST,
  HELI_HAPPINESS_BOOST,
  ORDINANCE_OPPOSITION_PENALTY_MULT,
  PASSENGER_CAP,
  QUEUE_MAX,
  ROUND_DAYS,
  SISTER_CITY_COST,
  SISTER_CITY_POP_GROWTH_BONUS,
  SISTER_CITY_TOURISM_BONUS,
  SUBWAY_MAX,
  SUBWAY_SPD,
  WATERBUS_SPD,
  WEATHER_INTERVAL_DAYS,
  WEDDING_HAPPINESS_BOOST,
  WEDDING_INTERVAL_DAYS,
  WEDDING_RADIUS,
} from './constants';
import {
  AlbumEntry,
  ChallengeResult,
  CityOrdinances,
  CityState,
  GRID_SIZE,
  OrdinanceHearingResult,
  OrdinanceKey,
  SisterCityInfo,
  StructureType,
  SubwayRoute,
  TileState,
  WaterbusRoute,
  WeatherType,
} from './types';

export const WATER_LEVEL_THRESHOLD = -0.35;

export interface Coords2D {
  x: number;
  z: number;
}

const CARDINAL_DIRS: Coords2D[] = [
  { x: 0, z: -1 }, // N = 1
  { x: 1, z: 0 }, // E = 2
  { x: 0, z: 1 }, // S = 4
  { x: -1, z: 0 }, // W = 8
];

export const MERGEABLE_STRUCTURES = new Set<StructureType>([
  'residential',
  'commercial',
  'industrial',
  'hospital',
  'park_small',
  'school',
  'library',
  'police_station',
  'fire_station',
  'parking_lot',
  'parking_plaza',
  'food_stall_street',
  'gallery_street',
  'recycling_center',
]);

export interface OrdinanceMeta {
  key: OrdinanceKey;
  label: string;
  desc: string;
  upkeep: number;
}

export const ORDINANCE_CATALOG: Record<OrdinanceKey, OrdinanceMeta> = {
  freeTransit: {
    key: 'freeTransit',
    label: '公共交通無料化条例',
    desc: '交通渋滞 -15% ＆ 幸福度 +6（半減時 +3）',
    upkeep: 25,
  },
  ecoConservation: {
    key: 'ecoConservation',
    label: '省エネ・公害削減条例',
    desc: '電力/水/ごみ消費 -15% ＆ 汚染 -20%（反対多数時は効果半減）',
    upkeep: 20,
  },
  beautification: {
    key: 'beautification',
    label: '都市緑化・景観条例',
    desc: '全市地価 +8 ＆ 幸福度 +5（反対多数時は効果半減）',
    upkeep: 30,
  },
  waterSaving: {
    key: 'waterSaving',
    label: '節水・雨水循環条例',
    desc: '水道使用 -18% ＆ 干ばつ耐性強化（反対多数時は効果半減）',
    upkeep: 18,
  },
  nightTourism: {
    key: 'nightTourism',
    label: '夜間観光ライトアップ条例',
    desc: '観光・水上バス・港湾収益 +18% ＆ 幸福度 +4',
    upkeep: 28,
  },
};

export const ALL_ORDINANCE_KEYS: OrdinanceKey[] = [
  'freeTransit',
  'ecoConservation',
  'beautification',
  'waterSaving',
  'nightTourism',
];

const SISTER_CITY_POOL: Array<{ name: string; studentName: string }> = [
  { name: 'サン・マルコ港市（イタリア）', studentName: 'マルコ・ロッシ' },
  { name: 'ル・アーヴル海浜市（フランス）', studentName: 'ソフィー・ローラン' },
  { name: 'ベルゲン・フィヨルド市（ノルウェー）', studentName: 'エリック・ハンセン' },
  { name: 'バンクーバー湾岸市（カナダ）', studentName: 'エマ・ウィルソン' },
  { name: 'サントリーニ白亜市（ギリシャ）', studentName: 'エレナ・コスタ' },
];

const SUBWAY_LINE_COLORS = ['#ef4444', '#38bdf8', '#22c55e', '#f59e0b'];

export function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 1337;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inGrid(x: number, z: number): boolean {
  return x >= 0 && x < GRID_SIZE && z >= 0 && z < GRID_SIZE;
}

export function isNavigableWater(tile: TileState): boolean {
  return (
    tile.terrainHeight <= WATER_LEVEL_THRESHOLD ||
    Boolean(tile.hasCanal) ||
    tile.structure === 'waterbus_stop'
  );
}

export function isOceanEdge(x: number, z: number): boolean {
  return x === 0 || x === GRID_SIZE - 1 || z === 0 || z === GRID_SIZE - 1;
}

export function isWaterAdjacentLand(grid: TileState[][], x: number, z: number): boolean {
  if (!inGrid(x, z)) return false;
  const self = grid[z][x];
  if (self.terrainHeight <= WATER_LEVEL_THRESHOLD || self.hasCanal) return false;
  if (isOceanEdge(x, z)) return true;
  for (const d of CARDINAL_DIRS) {
    const nx = x + d.x;
    const nz = z + d.z;
    if (inGrid(nx, nz) && isNavigableWater(grid[nz][nx])) {
      return true;
    }
  }
  return false;
}

export function isOceanAdjacentLand(grid: TileState[][], x: number, z: number): boolean {
  if (!inGrid(x, z)) return false;
  const self = grid[z][x];
  if (self.terrainHeight <= WATER_LEVEL_THRESHOLD || self.hasCanal) return false;
  if (isOceanEdge(x, z)) return true;
  for (const d of CARDINAL_DIRS) {
    const nx = x + d.x;
    const nz = z + d.z;
    if (inGrid(nx, nz) && grid[nz][nx].terrainHeight <= WATER_LEVEL_THRESHOLD) {
      return true;
    }
  }
  return false;
}

export function canDigCanalAt(grid: TileState[][], x: number, z: number): boolean {
  if (!inGrid(x, z)) return false;
  const self = grid[z][x];
  if (self.terrainHeight <= WATER_LEVEL_THRESHOLD || self.hasCanal) return false;
  if (self.zone !== null || self.hasRail || self.elevatedRoad !== null) return false;
  if (self.structure !== 'none' && self.structure !== 'road') return false;
  if (isOceanEdge(x, z)) return true;
  for (const d of CARDINAL_DIRS) {
    const nx = x + d.x;
    const nz = z + d.z;
    if (inGrid(nx, nz)) {
      const n = grid[nz][nx];
      if (n.terrainHeight <= WATER_LEVEL_THRESHOLD || n.hasCanal) return true;
    }
  }
  return false;
}

export function countBuiltFacilities(state: CityState): number {
  let count = 0;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const st = state.grid[z][x].structure;
      if (
        st !== 'none' &&
        st !== 'road' &&
        st !== 'residential' &&
        st !== 'commercial' &&
        st !== 'industrial'
      ) {
        count++;
      }
    }
  }
  return count;
}

export function canBuildCampaignStage(state: CityState): { ok: boolean; reason?: string } {
  const facilities = countBuiltFacilities(state);
  if (facilities < CAMPAIGN_MIN_FACILITIES) {
    return {
      ok: false,
      reason: `選挙の演説設営は施設を${CAMPAIGN_MIN_FACILITIES}つ以上建てると解禁されます（現在 ${facilities}）`,
    };
  }
  const daysLeft = (state.election?.nextElectionDay ?? ELECTION_INTERVAL_DAYS) - state.day;
  if (daysLeft < 1 || daysLeft > ELECTION_CAMPAIGN_WINDOW_DAYS) {
    return {
      ok: false,
      reason: `選挙の演説設営は選挙${ELECTION_CAMPAIGN_WINDOW_DAYS}日前〜前日のみ建設できます（次回選挙まで ${daysLeft}日）`,
    };
  }
  return { ok: true };
}

export function hasCruisePierBuilt(state: CityState): boolean {
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = state.grid[z][x];
      if (t.structure === 'cruise_pier' && !t.ruined) return true;
    }
  }
  return false;
}

export function canMergeBuildings(
  state: CityState,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { ok: true; originX: number; originZ: number; partX: number; partZ: number } | { ok: false; reason: string } {
  if (!inGrid(ax, az) || !inGrid(bx, bz)) {
    return { ok: false, reason: 'マップ範囲内の建物を選択してください' };
  }
  if (ax === bx && az === bz) {
    return { ok: false, reason: '別の建物を2つ目として選択してください' };
  }
  const a = state.grid[az][ax];
  const b = state.grid[bz][bx];

  if (!MERGEABLE_STRUCTURES.has(a.structure) || a.ruined) {
    return { ok: false, reason: '合体できる建物（住宅・商業・工業・病院など）を選択してください' };
  }
  if (!MERGEABLE_STRUCTURES.has(b.structure) || b.ruined) {
    return { ok: false, reason: '2つ目も合体可能な有効な建物を選択してください' };
  }
  if (a.structure !== b.structure) {
    return { ok: false, reason: '同じ種類の建物同士でないと合体できません' };
  }
  if (a.merged !== null || b.merged !== null) {
    return { ok: false, reason: 'すでに合体済みの建物は再合体できません' };
  }

  const dx = Math.abs(ax - bx);
  const dz = Math.abs(az - bz);
  if (dx === 0 && dz === 1) {
    return {
      ok: false,
      reason: '縦に並んだ建物は合体できません（横に隣接した建物を選んでください）',
    };
  }
  if (dz !== 0 || dx !== 1) {
    return {
      ok: false,
      reason: '横に隣接する2つの建物を選んでください（斜めや離れた建物は合体できません）',
    };
  }

  const originX = Math.min(ax, bx);
  const partX = Math.max(ax, bx);
  return { ok: true, originX, originZ: az, partX, partZ: az };
}

export function cleanupInvalidMerges(grid: TileState[][]): void {
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (!tile.merged) continue;
      if (tile.merged.spanX !== 2 || tile.merged.spanZ !== 1 || !MERGEABLE_STRUCTURES.has(tile.structure) || tile.ruined) {
        tile.merged = null;
        continue;
      }
      const ox = tile.merged.originX;
      const oz = tile.merged.originZ;
      const px = ox + 1;
      if (!inGrid(ox, oz) || !inGrid(px, oz)) {
        tile.merged = null;
        continue;
      }
      const origin = grid[oz][ox];
      const part = grid[oz][px];
      if (
        origin.structure === 'none' ||
        origin.structure !== part.structure ||
        origin.ruined ||
        part.ruined ||
        origin.merged?.role !== 'origin' ||
        part.merged?.role !== 'part' ||
        part.merged?.originX !== ox ||
        part.merged?.originZ !== oz
      ) {
        origin.merged = null;
        part.merged = null;
      }
    }
  }
}

export function computeCanalMask(grid: TileState[][], x: number, z: number): number {
  if (!inGrid(x, z)) return 0;
  const t = grid[z][x];
  if (!t.hasCanal && t.terrainHeight > WATER_LEVEL_THRESHOLD) return 0;
  let mask = 0;
  for (let i = 0; i < CARDINAL_DIRS.length; i++) {
    const nx = x + CARDINAL_DIRS[i].x;
    const nz = z + CARDINAL_DIRS[i].z;
    if (!inGrid(nx, nz)) {
      if (t.hasCanal) mask |= 1 << i;
      continue;
    }
    const n = grid[nz][nx];
    if (n.hasCanal || n.terrainHeight <= WATER_LEVEL_THRESHOLD || n.structure === 'waterbus_stop') {
      mask |= 1 << i;
    }
  }
  return mask;
}

export function computeSubwayMask(grid: TileState[][], x: number, z: number): number {
  if (!inGrid(x, z)) return 0;
  const t = grid[z][x];
  const isSub = t.hasSubwayTunnel || t.structure === 'subway_station' || t.structure === 'interchange_station';
  if (!isSub) return 0;
  let mask = 0;
  for (let i = 0; i < CARDINAL_DIRS.length; i++) {
    const nx = x + CARDINAL_DIRS[i].x;
    const nz = z + CARDINAL_DIRS[i].z;
    if (!inGrid(nx, nz)) continue;
    const n = grid[nz][nx];
    if (n.hasSubwayTunnel || n.structure === 'subway_station' || n.structure === 'interchange_station') {
      mask |= 1 << i;
    }
  }
  return mask;
}

function findWaterPath(grid: TileState[][], start: Coords2D, goal: Coords2D): Coords2D[] | null {
  const visited = new Uint8Array(GRID_SIZE * GRID_SIZE);
  const parent = new Int32Array(GRID_SIZE * GRID_SIZE).fill(-1);
  const queue: number[] = [];
  const startIdx = start.z * GRID_SIZE + start.x;
  const goalIdx = goal.z * GRID_SIZE + goal.x;
  visited[startIdx] = 1;
  queue.push(startIdx);
  let head = 0;
  let found = false;

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const cz = Math.floor(cur / GRID_SIZE);
    const cx = cur - cz * GRID_SIZE;
    for (const d of CARDINAL_DIRS) {
      const nx = cx + d.x;
      const nz = cz + d.z;
      if (!inGrid(nx, nz)) continue;
      const nt = grid[nz][nx];
      const nIdx = nz * GRID_SIZE + nx;
      if (visited[nIdx]) continue;
      if (isNavigableWater(nt) || (nx === goal.x && nz === goal.z)) {
        visited[nIdx] = 1;
        parent[nIdx] = cur;
        queue.push(nIdx);
      }
    }
  }

  if (!found) return null;
  const path: Coords2D[] = [];
  let c = goalIdx;
  while (c !== -1) {
    const z = Math.floor(c / GRID_SIZE);
    const x = c - z * GRID_SIZE;
    path.push({ x, z });
    c = parent[c];
  }
  path.reverse();
  return path;
}

export function computeWaterbusRoutes(state: CityState): WaterbusRoute[] {
  const { grid } = state;
  const stops: Coords2D[] = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      if (t.structure === 'waterbus_stop' && !t.ruined) {
        stops.push({ x, z });
        const key = `${x},${z}`;
        if (state.waterbusStopsQueue[key] === undefined) {
          state.waterbusStopsQueue[key] = 2;
        }
      }
    }
  }

  if (stops.length < 2) return [];

  // Group stops into connected components over navigable water
  const used = new Set<number>();
  const routes: WaterbusRoute[] = [];
  let routeId = 1;

  for (let i = 0; i < stops.length; i++) {
    if (used.has(i)) continue;
    const comp: Coords2D[] = [stops[i]];
    used.add(i);
    let expanded = true;
    while (expanded) {
      expanded = false;
      for (let j = 0; j < stops.length; j++) {
        if (used.has(j)) continue;
        const p = findWaterPath(grid, comp[comp.length - 1], stops[j]);
        if (p && p.length >= 2) {
          comp.push(stops[j]);
          used.add(j);
          expanded = true;
        }
      }
    }

    if (comp.length >= 3) {
      // Loop route connecting all stops in cycle without turnarounds
      const loopPath: Coords2D[] = [];
      let validLoop = true;
      for (let k = 0; k < comp.length; k++) {
        const a = comp[k];
        const b = comp[(k + 1) % comp.length];
        const seg = findWaterPath(grid, a, b);
        if (!seg || seg.length < 2) {
          validLoop = false;
          break;
        }
        if (k === 0) loopPath.push(...seg);
        else loopPath.push(...seg.slice(1));
      }
      if (validLoop && loopPath.length >= 4) {
        routes.push({
          id: routeId++,
          stopCoords: comp,
          path: loopPath,
          isLoop: true,
          speed: WATERBUS_SPD,
          capacity: PASSENGER_CAP,
          passengers: Math.min(PASSENGER_CAP, comp.length * 3),
        });
        continue;
      }
    }

    if (comp.length >= 2) {
      const seg = findWaterPath(grid, comp[0], comp[1]);
      if (seg && seg.length >= 2) {
        const shuttle = [...seg, ...seg.slice(0, -1).reverse()];
        routes.push({
          id: routeId++,
          stopCoords: comp.slice(0, 2),
          path: shuttle,
          isLoop: false,
          speed: WATERBUS_SPD,
          capacity: PASSENGER_CAP,
          passengers: Math.min(PASSENGER_CAP, 5),
        });
      }
    }
  }

  return routes;
}

export function advanceWaterbusQueues(state: CityState, deltaMs = 900): void {
  if (!state.waterbusStopsQueue) state.waterbusStopsQueue = {};
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
  const inc = Math.floor(deltaMs / 900);
  if (inc <= 0) return;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = state.grid[z][x];
      if (t.structure === 'waterbus_stop' && !t.ruined) {
        const key = `${x},${z}`;
        const cur = state.waterbusStopsQueue[key] ?? 0;
        state.waterbusStopsQueue[key] = Math.min(QUEUE_MAX, cur + inc);
      }
    }
  }
}

function findSubwayPath(grid: TileState[][], start: Coords2D, goal: Coords2D): Coords2D[] | null {
  const isSubNode = (t: TileState) =>
    t.hasSubwayTunnel || t.structure === 'subway_station' || t.structure === 'interchange_station';
  if (!isSubNode(grid[start.z][start.x]) || !isSubNode(grid[goal.z][goal.x])) return null;
  const visited = new Uint8Array(GRID_SIZE * GRID_SIZE);
  const parent = new Int32Array(GRID_SIZE * GRID_SIZE).fill(-1);
  const queue: number[] = [];
  const startIdx = start.z * GRID_SIZE + start.x;
  const goalIdx = goal.z * GRID_SIZE + goal.x;
  visited[startIdx] = 1;
  queue.push(startIdx);
  let head = 0;
  let found = false;

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const cz = Math.floor(cur / GRID_SIZE);
    const cx = cur - cz * GRID_SIZE;
    for (const d of CARDINAL_DIRS) {
      const nx = cx + d.x;
      const nz = cz + d.z;
      if (!inGrid(nx, nz) || !isSubNode(grid[nz][nx])) continue;
      const nIdx = nz * GRID_SIZE + nx;
      if (!visited[nIdx]) {
        visited[nIdx] = 1;
        parent[nIdx] = cur;
        queue.push(nIdx);
      }
    }
  }

  if (!found) return null;
  const path: Coords2D[] = [];
  let c = goalIdx;
  while (c !== -1) {
    const z = Math.floor(c / GRID_SIZE);
    const x = c - z * GRID_SIZE;
    path.push({ x, z });
    c = parent[c];
  }
  path.reverse();
  return path;
}

export function computeSubwayRoutes(state: CityState): SubwayRoute[] {
  const { grid } = state;
  const stations: Array<{ x: number; z: number; lvl: number }> = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      if ((t.structure === 'subway_station' || t.structure === 'interchange_station') && !t.ruined) {
        stations.push({ x, z, lvl: Math.max(1, t.level || 1) });
      }
    }
  }

  if (stations.length < 2) return [];

  const routes: SubwayRoute[] = [];
  let id = 1;
  for (let i = 0; i < stations.length && routes.length < SUBWAY_MAX; i++) {
    for (let j = i + 1; j < stations.length && routes.length < SUBWAY_MAX; j++) {
      const path = findSubwayPath(grid, stations[i], stations[j]);
      if (path && path.length >= 2) {
        const lineIdx = routes.length;
        const maxLvl = Math.max(stations[i].lvl, stations[j].lvl);
        routes.push({
          id: id++,
          lineIndex: lineIdx,
          colorHex: SUBWAY_LINE_COLORS[lineIdx % SUBWAY_LINE_COLORS.length],
          path: [...path, ...path.slice(0, -1).reverse()],
          speed: SUBWAY_SPD + (maxLvl - 1) * 0.5,
          carCount: maxLvl >= 3 ? 4 : maxLvl === 2 ? 3 : 2,
        });
      }
    }
  }
  return routes;
}

export function getOrdinanceEffectMultiplier(state: CityState, key: OrdinanceKey): number {
  if (!state.ordinances?.[key]) return 0;
  const hearing = state.ordinanceHearings?.[key];
  if (hearing && hearing.opposed > hearing.inFavor) {
    return ORDINANCE_OPPOSITION_PENALTY_MULT;
  }
  return 1;
}

export function holdOrdinanceHearing(state: CityState, key: OrdinanceKey): OrdinanceHearingResult {
  const rng = createSeededRng((state.runSeed || 1) + state.day * 97 + key.length * 31);
  const metrics = state.metrics;
  const happyFactor = (metrics.happiness - 65) * 0.6;
  const fundsFactor = state.funds > 15000 ? 10 : state.funds < 3000 ? -15 : 0;

  let baseSupport = 52 + happyFactor + fundsFactor + (rng() - 0.5) * 36;
  if (key === 'freeTransit' && metrics.congestedRoads > 0) baseSupport += 14;
  if (key === 'ecoConservation' && metrics.powerProduced > metrics.powerConsumed * 1.2) baseSupport += 8;
  if (key === 'beautification' && state.funds < 8000) baseSupport -= 18;
  if (key === 'waterSaving' && state.weather?.current === 'drought') baseSupport += 18;
  if (key === 'nightTourism' && metrics.congestedRoads > 5) baseSupport -= 12;

  const pctFavor = Math.max(18, Math.min(86, Math.round(baseSupport)));
  const totalVoters = Math.max(40, Math.min(300, Math.round(40 + metrics.population * 0.6)));
  const inFavor = Math.round((totalVoters * pctFavor) / 100);
  const opposed = totalVoters - inFavor;
  const opposedMajority = opposed > inFavor;

  const result: OrdinanceHearingResult = {
    key,
    inFavor,
    opposed,
    effectMultiplier: opposedMajority ? ORDINANCE_OPPOSITION_PENALTY_MULT : 1.0,
    canRepeal: opposedMajority,
    heldOnDay: state.day,
  };
  if (!state.ordinanceHearings) state.ordinanceHearings = {};
  state.ordinanceHearings[key] = result;
  return result;
}

export function repealAndReplaceOrdinance(
  state: CityState,
  oldKey: OrdinanceKey,
  newKey: OrdinanceKey,
): { ok: boolean; reason?: string } {
  if (oldKey === newKey) {
    return { ok: false, reason: '異なる代替条例を選択してください' };
  }
  const hearing = state.ordinanceHearings?.[oldKey];
  if (!hearing || !hearing.canRepeal) {
    return { ok: false, reason: '公聴会で反対多数の条例のみ撤回・差し替えできます' };
  }
  if (!state.ordinanceRepealedDay) state.ordinanceRepealedDay = {};
  state.ordinances[oldKey] = false;
  state.ordinanceRepealedDay[oldKey] = state.day;
  delete state.ordinanceHearings[oldKey];

  const pool = state.activeOrdinancePool ?? ['freeTransit', 'ecoConservation', 'beautification'];
  state.activeOrdinancePool = pool.map((k) => (k === oldKey ? newKey : k));
  state.ordinances[newKey] = true;
  state.revision += 1;
  return { ok: true };
}

export function distributeTourismBrochure(state: CityState): { ok: boolean; reason?: string } {
  if ((state.weddingPostcardCount ?? 0) < BROCHURE_UNLOCK_POSTCARDS) {
    return {
      ok: false,
      reason: `挙式の絵葉書が${BROCHURE_UNLOCK_POSTCARDS}枚以上貯まると発行できます（現在 ${state.weddingPostcardCount ?? 0}枚）`,
    };
  }
  if (state.funds < BROCHURE_COST) {
    return { ok: false, reason: `発行費用 $${BROCHURE_COST} が不足しています` };
  }
  state.funds -= BROCHURE_COST;
  state.brochuresDistributed = (state.brochuresDistributed ?? 0) + 1;
  state.revision += 1;
  return { ok: true };
}

export function formSisterCityAgreement(state: CityState): { ok: boolean; sisterCity?: SisterCityInfo; reason?: string } {
  if (!state.sisterCities) state.sisterCities = [];
  if (state.sisterCities.length >= SISTER_CITY_POOL.length) {
    return { ok: false, reason: '提携可能なすべての姉妹都市と提携済みです' };
  }
  if (state.funds < SISTER_CITY_COST) {
    return { ok: false, reason: `姉妹都市提携費用 $${SISTER_CITY_COST.toLocaleString()} が不足しています` };
  }
  const tpl = SISTER_CITY_POOL[state.sisterCities.length];
  const entry: SisterCityInfo = {
    id: `sister_${state.sisterCities.length + 1}`,
    name: tpl.name,
    establishedDay: state.day,
    studentName: tpl.studentName,
  };
  state.funds -= SISTER_CITY_COST;
  state.sisterCities.push(entry);

  // Set up exchange student documentary target if residential & school/park/gallery exists
  let resTile: Coords2D | null = null;
  let destTile: Coords2D | null = null;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = state.grid[z][x];
      if (!resTile && t.structure === 'residential' && !t.ruined) resTile = { x, z };
      if (
        !destTile &&
        (t.structure === 'university' || t.structure === 'school' || t.structure === 'gallery_street' || t.structure === 'library') &&
        !t.ruined
      ) {
        destTile = { x, z };
      }
    }
  }
  const start = resTile ?? destTile ?? { x: 17, z: 17 };
  const dest = destTile ?? resTile ?? { x: 18, z: 17 };
  state.trackedStudent = {
    kind: 'student',
    name: tpl.studentName,
    homeX: start.x,
    homeZ: start.z,
    destX: dest.x,
    destZ: dest.z,
    startedDay: state.day,
    originCity: tpl.name,
  };
  state.revision += 1;
  return { ok: true, sisterCity: entry };
}

export function bookNightHeliFlight(
  state: CityState,
  specialFireworks: boolean,
): { ok: boolean; reason?: string } {
  let hasHeliport = false;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = state.grid[z][x];
      if (t.structure === 'heliport' && !t.ruined && t.hasPower && t.hasWater) {
        hasHeliport = true;
        break;
      }
    }
    if (hasHeliport) break;
  }
  if (!hasHeliport) {
    return { ok: false, reason: '稼働中のヘリポート（電気・水道接続済）が必要です' };
  }
  if (specialFireworks) {
    if (!state.fireworksTonight) {
      return { ok: false, reason: '花火特別遊覧便は花火大会の夜のみ実施できます' };
    }
    const cost = HELI_FLIGHT_COST + 300;
    if (state.funds < cost) {
      return { ok: false, reason: `費用 $${cost} が不足しています` };
    }
    state.funds -= cost;
    state.fireworksHeliActiveDays = Math.max(state.fireworksHeliActiveDays ?? 0, 2);
    state.revision += 1;
    return { ok: true };
  }

  if (state.funds < HELI_FLIGHT_COST) {
    return { ok: false, reason: `費用 $${HELI_FLIGHT_COST} が不足しています` };
  }
  state.funds -= HELI_FLIGHT_COST;
  state.nightHeliActiveDays = Math.max(state.nightHeliActiveDays ?? 0, 2);
  state.revision += 1;
  return { ok: true };
}

export function addAlbumEntry(state: CityState, entry: Omit<AlbumEntry, 'id'>): AlbumEntry {
  if (!state.album) state.album = [];
  const item: AlbumEntry = {
    ...entry,
    id: `${entry.kind}_${state.day}_${state.album.length + 1}`,
  };
  state.album.push(item);
  if (state.album.length > 48) {
    state.album = state.album.slice(-48);
  }
  return item;
}

export function computeApprovalRating(state: CityState): number {
  const m = state.metrics;
  const avgTax = (state.taxRates.residential + state.taxRates.commercial + state.taxRates.industrial) / 3;
  const taxPenalty = avgTax > 9 ? (avgTax - 9) * 3.2 : (9 - avgTax) * 1.5;
  const congestionPenalty = Math.min(18, m.congestedRoads * 2.2);
  const ruinPenalty = Math.min(25, m.ruinedBuildings * 6);
  const campaignBoost = state.election?.campaignBoost ?? 0;
  const sisterBonus = Math.min(10, (state.sisterCities?.length ?? 0) * 2.5);
  const eventBonus = state.activeEvent ? 4 : 0;

  const raw = m.happiness * 0.85 + 10 - taxPenalty - congestionPenalty - ruinPenalty + campaignBoost + sisterBonus + eventBonus;
  return Math.max(5, Math.min(99, Math.round(raw)));
}

export function getWeatherLabel(w: WeatherType): string {
  if (w === 'heavy_rain') return '豪雨';
  if (w === 'drought') return '干ばつ';
  return '快晴';
}

export function computeDailySystemsAndTourism(state: CityState): {
  waterbusFares: number;
  airHeliFares: number;
  sightseeingRevenue: number;
  fishingHarbor: number;
  landmarkTickets: number;
  sisterCityBonusPct: number;
  approval: number;
  weatherPenalty: number;
  weddingCenter: Coords2D | null;
} {
  const { grid } = state;
  const sisterCount = state.sisterCities?.length ?? 0;
  const brochureCount = state.brochuresDistributed ?? 0;
  const nightTourismMult = state.ordinances?.nightTourism
    ? 1 + 0.18 * getOrdinanceEffectMultiplier(state, 'nightTourism')
    : 1;
  const sisterMult =
    1 + sisterCount * SISTER_CITY_TOURISM_BONUS + brochureCount * BROCHURE_TOURISM_BONUS;
  const sisterCityBonusPct = Math.round((sisterMult - 1) * 100);

  let airHeliFares = 0;
  let fishingHarbor = 0;
  let sightseeingRevenue = 0;
  let landmarkTickets = 0;
  let weddingCenter: Coords2D | null = null;
  let sewageCapacityCount = 0;
  let campaignStageCount = 0;
  const busStopBonusCoords: Coords2D[] = [];

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      if (t.ruined) continue;
      if (t.structure === 'sightseeing_bus_stop' && t.hasPower && t.hasWater) {
        busStopBonusCoords.push({ x, z });
      }
      if (t.structure === 'sewage_plant' && t.hasPower) {
        sewageCapacityCount += t.level || 1;
      }
      if (t.structure === 'campaign_stage') {
        campaignStageCount++;
      }
    }
  }

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      if (t.ruined || t.structure === 'none' || t.structure === 'road') continue;
      const lvl = Math.max(1, Math.min(3, t.level || 1));
      const active = t.hasPower && t.hasWater;
      const nearBusStop = busStopBonusCoords.some((b) => Math.hypot(b.x - x, b.z - z) <= 4.5);
      const busBonusMult = nearBusStop ? 1.25 : 1;

      if (!active) continue;
      if (t.structure === 'airport') {
        airHeliFares += Math.round((140 + lvl * 55 + state.metrics.population * 0.15) * sisterMult);
      } else if (t.structure === 'heliport') {
        airHeliFares += Math.round((65 + lvl * 25) * sisterMult);
      } else if (t.structure === 'cruise_pier') {
        sightseeingRevenue += Math.round(135 * lvl * sisterMult * busBonusMult * nightTourismMult);
      } else if (t.structure === 'fishing_harbor') {
        fishingHarbor += Math.round((65 + lvl * 24) * (state.hour >= 18 || state.hour <= 5 ? 1.35 : 1));
      } else if (t.structure === 'food_stall_street') {
        const festMult = state.fireworksTonight || state.activeEvent ? 1.85 : 1;
        sightseeingRevenue += Math.round(45 * lvl * festMult * sisterMult * busBonusMult * nightTourismMult);
      } else if (t.structure === 'gallery_street') {
        sightseeingRevenue += Math.round(58 * lvl * sisterMult * busBonusMult * nightTourismMult);
      } else if (t.structure === 'sightseeing_bus_stop') {
        sightseeingRevenue += Math.round(36 * sisterMult);
      } else if (t.structure === 'wedding_venue') {
        weddingCenter = { x, z };
        sightseeingRevenue += Math.round(80 * sisterMult);
      } else if (t.structure === 'lighthouse') {
        sightseeingRevenue += Math.round(30 * sisterMult * nightTourismMult);
      } else if (t.structure === 'stadium') {
        landmarkTickets += lvl === 3 ? 95 : lvl === 2 ? 65 : 40;
      } else if (t.structure === 'ferris_wheel') {
        landmarkTickets += Math.round((lvl === 3 ? 56 : lvl === 2 ? 38 : 24) * busBonusMult);
      } else if (t.structure === 'merry_go_round') {
        landmarkTickets += Math.round((lvl === 3 ? 62 : lvl === 2 ? 42 : 26) * busBonusMult);
      } else if (t.structure === 'sky_tower') {
        landmarkTickets += Math.round((lvl === 3 ? 115 : lvl === 2 ? 80 : 55) * busBonusMult);
      } else if (t.structure === 'opera_house') {
        landmarkTickets += Math.round((lvl === 3 ? 96 : lvl === 2 ? 68 : 48) * busBonusMult);
      } else if (t.structure === 'dome_pavilion') {
        landmarkTickets += Math.round((lvl === 3 ? 85 : lvl === 2 ? 60 : 42) * busBonusMult);
      }
    }
  }

  let waterbusFares = 0;
  for (const r of state.waterbusRoutes ?? []) {
    waterbusFares += Math.round((r.isLoop ? 75 : 45) * r.stopCoords.length * nightTourismMult);
  }

  // Weather penalty calculation
  const weather = state.weather?.current ?? 'clear';
  let weatherPenalty = 0;
  if (weather === 'drought') {
    const waterBuffer = state.metrics.waterProduced - state.metrics.waterConsumed * 1.15;
    if (waterBuffer < 0) {
      weatherPenalty = state.ordinances?.waterSaving ? 5 : 10;
    } else {
      weatherPenalty = 2;
    }
  } else if (weather === 'heavy_rain') {
    if (sewageCapacityCount === 0 && state.metrics.population >= 40) {
      weatherPenalty = 8;
    } else {
      weatherPenalty = 2;
    }
  }
  if (state.weather) {
    state.weather.happinessPenalty = weatherPenalty;
  }

  if (state.election) {
    state.election.campaignBoost = Math.min(24, campaignStageCount * 12);
  }

  const approval = computeApprovalRating(state);

  return {
    waterbusFares,
    airHeliFares,
    sightseeingRevenue,
    fishingHarbor,
    landmarkTickets,
    sisterCityBonusPct,
    approval,
    weatherPenalty,
    weddingCenter,
  };
}

export function stepDailyPhase12(state: CityState): {
  electionResult?: { day: number; won: boolean; approval: number };
  weddingTriggered?: boolean;
  fireworksTriggered?: boolean;
  challengeCompleted?: ChallengeResult;
} {
  const rng = createSeededRng((state.runSeed || 1) + state.day * 271);
  let electionResult: { day: number; won: boolean; approval: number } | undefined;
  let weddingTriggered = false;
  let fireworksTriggered = false;
  let challengeCompleted: ChallengeResult | undefined;

  if (state.weddingActiveDays > 0) state.weddingActiveDays--;
  if (state.nightHeliActiveDays > 0) state.nightHeliActiveDays--;
  if (state.fireworksHeliActiveDays > 0) state.fireworksHeliActiveDays--;
  if (state.election?.taxPenaltyDaysRemaining > 0) state.election.taxPenaltyDaysRemaining--;

  // 1. Weather cycle
  if (!state.weather) {
    state.weather = { current: 'clear', daysUntilChange: WEATHER_INTERVAL_DAYS, happinessPenalty: 0 };
  }
  state.weather.daysUntilChange -= 1;
  if (state.weather.daysUntilChange <= 0) {
    const roll = rng();
    state.weather.current = roll < 0.58 ? 'clear' : roll < 0.8 ? 'heavy_rain' : 'drought';
    state.weather.daysUntilChange = WEATHER_INTERVAL_DAYS;
  }

  // 2. Fireworks schedule (random night event once facilities / population grow, or day % 8)
  const hasTourismOrPark =
    state.metrics.population >= 40 || countBuiltFacilities(state) >= 4;
  state.fireworksTonight = Boolean(hasTourismOrPark && (state.day % 8 === 0 || rng() < 0.16));
  if (state.fireworksTonight) {
    fireworksTriggered = true;
  }

  // 3. Scheduled Cruise Deck Wedding + Wedding Postcard
  let hasWeddingVenue = false;
  for (let z = 0; z < GRID_SIZE && !hasWeddingVenue; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = state.grid[z][x];
      if (t.structure === 'wedding_venue' && !t.ruined && t.hasPower && t.hasWater) {
        hasWeddingVenue = true;
        break;
      }
    }
  }
  if (hasWeddingVenue && hasCruisePierBuilt(state) && state.day % WEDDING_INTERVAL_DAYS === 0) {
    state.weddingActiveDays = 2;
    state.weddingPostcardCount = (state.weddingPostcardCount ?? 0) + 1;
    addAlbumEntry(state, {
      kind: 'wedding_postcard',
      day: state.day,
      title: `港の船上ウェディング絵葉書 #${state.weddingPostcardCount}`,
      caption: `${state.cityName}の港で祝福の船上挙式が開催されました（周辺幸福度 +${WEDDING_HAPPINESS_BOOST}%）`,
    });
    weddingTriggered = true;
  }

  // 4. Elections
  if (state.election && state.day >= state.election.nextElectionDay) {
    const approval = state.metrics.approval ?? computeApprovalRating(state);
    const won = approval >= 50;
    state.election.lastApproval = approval;
    state.election.lastElectionWon = won;
    state.election.taxPenaltyDaysRemaining = won ? 0 : ELECTION_INTERVAL_DAYS;
    state.election.history.push({ day: state.day, approval, won });
    state.election.nextElectionDay = state.day + ELECTION_INTERVAL_DAYS;
    state.election.campaignBoost = 0;

    // Dismantle campaign stages after election finishes
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (state.grid[z][x].structure === 'campaign_stage') {
          state.grid[z][x].structure = 'none';
          state.grid[z][x].level = 0;
        }
      }
    }
    electionResult = { day: state.day, won, approval };
  }

  // 5. Update Best Population Record
  if (state.metrics.population > (state.bestPopulation ?? 0)) {
    state.bestPopulation = state.metrics.population;
  }

  // 6. Challenge Mode 60-day completion & Bankruptcy check
  if (state.gameMode === 'challenge' && !state.challengeResult) {
    if (state.funds < 0 && state.day >= 3) {
      state.negativeFundsDays = (state.negativeFundsDays ?? 0) + 1;
    } else {
      state.negativeFundsDays = 0;
    }

    if (state.negativeFundsDays >= BANKRUPTCY_DAYS) {
      const score = Math.max(
        0,
        state.metrics.population * 12 + state.metrics.happiness * 20,
      );
      challengeCompleted = {
        outcome: 'bankruptcy',
        finalDay: state.day,
        finalPopulation: state.metrics.population,
        finalFunds: state.funds,
        finalHappiness: state.metrics.happiness,
        finalApproval: state.metrics.approval,
        score,
        isNewRecord: state.metrics.population >= state.bestPopulation && state.metrics.population > 0,
      };
      state.challengeResult = challengeCompleted;
    } else if (state.day >= ROUND_DAYS) {
      const score = Math.round(
        state.metrics.population * 15 +
          Math.max(0, state.funds) * 0.12 +
          state.metrics.happiness * 35 +
          state.metrics.approval * 25 +
          (state.sisterCities?.length ?? 0) * 800,
      );
      challengeCompleted = {
        outcome: 'victory',
        finalDay: state.day,
        finalPopulation: state.metrics.population,
        finalFunds: state.funds,
        finalHappiness: state.metrics.happiness,
        finalApproval: state.metrics.approval,
        score,
        isNewRecord: state.metrics.population >= state.bestPopulation && state.metrics.population > 0,
      };
      state.challengeResult = challengeCompleted;
    }
  }

  return {
    electionResult,
    weddingTriggered,
    fireworksTriggered,
    challengeCompleted,
  };
}

export function getSisterCityPopGrowthMult(state: CityState): number {
  return 1 + (state.sisterCities?.length ?? 0) * SISTER_CITY_POP_GROWTH_BONUS;
}

export function getWaterbusLoopHappinessBoost(state: CityState): number {
  const loops = (state.waterbusRoutes ?? []).filter((r) => r.isLoop).length;
  return loops * 8;
}

export function getWeddingTileHappinessBoost(state: CityState, x: number, z: number): number {
  if ((state.weddingActiveDays ?? 0) <= 0) return 0;
  for (let wz = 0; wz < GRID_SIZE; wz++) {
    for (let wx = 0; wx < GRID_SIZE; wx++) {
      const t = state.grid[wz][wx];
      if (t.structure === 'wedding_venue' && !t.ruined && Math.hypot(wx - x, wz - z) <= WEDDING_RADIUS) {
        return WEDDING_HAPPINESS_BOOST;
      }
    }
  }
  return 0;
}

export function getHeliHappinessBoost(state: CityState): number {
  let boost = 0;
  if ((state.nightHeliActiveDays ?? 0) > 0) boost = Math.max(boost, HELI_HAPPINESS_BOOST);
  if ((state.fireworksHeliActiveDays ?? 0) > 0) boost = Math.max(boost, FIREWORKS_HELI_BOOST);
  return boost;
}

export function applyDefault12FieldsToCity(state: CityState, bestPopulation = 0): void {
  if (!state.gameMode) state.gameMode = 'endless';
  if (!state.runSeed) state.runSeed = 20261207;
  if (!state.ordinanceHearings) state.ordinanceHearings = {};
  if (!state.ordinanceRepealedDay) state.ordinanceRepealedDay = {};
  if (!state.activeOrdinancePool) state.activeOrdinancePool = ['freeTransit', 'ecoConservation', 'beautification'];
  if (!state.ordinances) {
    state.ordinances = {
      freeTransit: false,
      ecoConservation: false,
      beautification: false,
      waterSaving: false,
      nightTourism: false,
    };
  } else {
    state.ordinances = {
      freeTransit: Boolean(state.ordinances.freeTransit),
      ecoConservation: Boolean(state.ordinances.ecoConservation),
      beautification: Boolean(state.ordinances.beautification),
      waterSaving: Boolean((state.ordinances as CityOrdinances).waterSaving),
      nightTourism: Boolean((state.ordinances as CityOrdinances).nightTourism),
    };
  }
  if (!state.election) {
    state.election = {
      nextElectionDay: ELECTION_INTERVAL_DAYS,
      lastApproval: 75,
      lastElectionWon: true,
      taxPenaltyDaysRemaining: 0,
      campaignBoost: 0,
      history: [],
    };
  }
  if (!state.weather) {
    state.weather = { current: 'clear', daysUntilChange: WEATHER_INTERVAL_DAYS, happinessPenalty: 0 };
  }
  if (!state.waterbusStopsQueue) state.waterbusStopsQueue = {};
  if (!state.waterbusRoutes) state.waterbusRoutes = [];
  if (!state.subwayRoutes) state.subwayRoutes = [];
  if (!state.sisterCities) state.sisterCities = [];
  if (typeof state.brochuresDistributed !== 'number') state.brochuresDistributed = 0;
  if (typeof state.weddingPostcardCount !== 'number') state.weddingPostcardCount = 0;
  if (typeof state.weddingActiveDays !== 'number') state.weddingActiveDays = 0;
  if (typeof state.fireworksTonight !== 'boolean') state.fireworksTonight = false;
  if (typeof state.nightHeliActiveDays !== 'number') state.nightHeliActiveDays = 0;
  if (typeof state.fireworksHeliActiveDays !== 'number') state.fireworksHeliActiveDays = 0;
  if (!state.album) state.album = [];
  if (state.trackedCitizen === undefined) state.trackedCitizen = null;
  if (state.trackedStudent === undefined) state.trackedStudent = null;
  if (typeof state.negativeFundsDays !== 'number') state.negativeFundsDays = 0;
  state.bestPopulation = Math.max(state.bestPopulation ?? 0, bestPopulation);
  if (state.challengeResult === undefined) state.challengeResult = null;
}

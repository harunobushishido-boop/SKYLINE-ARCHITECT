import {
  CarRoute,
  CityMetrics,
  CityOrdinances,
  CityState,
  GRID_SIZE,
  INITIAL_FUNDS,
  RCIDemand,
  RoadElevation,
  SECTOR_COUNT,
  SECTOR_SIZE,
  StructureType,
  TILE_SIZE,
  TOOL_SPECS,
  TaxRates,
  TileInspectorInfo,
  TileState,
  ToolId,
  ZoneType,
} from './types';

export const DEFAULT_TAX_RATES: TaxRates = {
  residential: 9,
  commercial: 9,
  industrial: 9,
};

export const DEFAULT_ORDINANCES: CityOrdinances = {
  freeTransit: false,
  ecoConservation: false,
  beautification: false,
};

export const LOAN_UNIT_AMOUNT = 10000;
export const LOAN_UNIT_INTEREST = 65;

export const CITY_MILESTONES: Array<{ threshold: number; title: string; reward: number }> = [
  { threshold: 80, title: '小さな町', reward: 2000 },
  { threshold: 280, title: '中核都市', reward: 5000 },
  { threshold: 700, title: '大都市', reward: 12000 },
  { threshold: 1500, title: 'メガロポリス', reward: 25000 },
];

export const WATER_LEVEL = -0.35;
export const ROAD_UTILITY_EMBED_COST = 15;

export const FACILITY_OUTPUT_MULT: Record<1 | 2 | 3, number> = { 1: 1, 2: 2.1, 3: 3.7 };
export const FACILITY_UPKEEP_MULT: Record<1 | 2 | 3, number> = { 1: 1, 2: 1.45, 3: 2.0 };
export const FACILITY_EFFECT_MULT: Record<1 | 2 | 3, number> = { 1: 1, 2: 1.45, 3: 1.95 };

const UPGRADEABLE_STRUCTURES = new Set<StructureType>([
  'wind_turbine',
  'solar_plant',
  'coal_plant',
  'water_tower',
  'sewage_plant',
  'garbage_dump',
  'recycling_center',
  'park_small',
  'fountain_plaza',
  'school',
  'hospital',
  'police_station',
  'fire_station',
  'bus_depot',
]);

export function isUpgradeableFacility(structure: StructureType): boolean {
  return UPGRADEABLE_STRUCTURES.has(structure);
}

export function getFacilityUpgradeInfo(
  structure: StructureType,
  currentLevel: 0 | 1 | 2 | 3,
): { cost: number; benefit: string } | null {
  if (!isUpgradeableFacility(structure) || currentLevel < 1 || currentLevel >= 3) return null;
  const spec = TOOL_SPECS[structure as ToolId];
  if (!spec) return null;
  const curLvl = (currentLevel === 2 ? 2 : 1) as 1 | 2;
  const nextLevel = (curLvl + 1) as 2 | 3;
  const cost = Math.round((spec.cost * (nextLevel === 2 ? 1.15 : 1.95)) / 10) * 10;

  let benefit = '';
  if (spec.powerOutput > 0) {
    const curPow = Math.round(spec.powerOutput * FACILITY_OUTPUT_MULT[curLvl]);
    const nxtPow = Math.round(spec.powerOutput * FACILITY_OUTPUT_MULT[nextLevel]);
    if (structure === 'garbage_dump') {
      const curCap = curLvl === 1 ? 160 : 350;
      const nxtCap = nextLevel === 2 ? 350 : 640;
      benefit = `処理 ${curCap}→${nxtCap}t · 余熱発電 ${curPow}→${nxtPow} MW`;
    } else if (structure === 'coal_plant' && nextLevel === 3) {
      benefit = `発電 ${curPow}→${nxtPow} MW · 脱硫装置で汚染軽減`;
    } else {
      benefit = `発電出力 ${curPow} → ${nxtPow} MW`;
    }
  } else if (spec.waterOutput > 0) {
    const curWat = Math.round(spec.waterOutput * FACILITY_OUTPUT_MULT[curLvl]);
    const nxtWat = Math.round(spec.waterOutput * FACILITY_OUTPUT_MULT[nextLevel]);
    benefit =
      structure === 'sewage_plant'
        ? `再生水 ${curWat}→${nxtWat} kL · 水質浄化範囲拡大`
        : `給水能力 ${curWat} → ${nxtWat} kL`;
  } else if (structure === 'recycling_center') {
    const curCap = curLvl === 1 ? 120 : 260;
    const nxtCap = nextLevel === 2 ? 260 : 480;
    benefit = `資源処理 ${curCap}→${nxtCap}t · 環境浄化強化`;
  } else if (structure === 'bus_depot') {
    benefit = nextLevel === 2 ? '渋滞緩和 35%→48% · 市バス増便' : '渋滞緩和 48%→60% · 高頻度運行';
  } else if (structure === 'school') {
    benefit = nextLevel === 2 ? '成長速度 +40% · 効果範囲拡大' : '成長速度 +60% · 幸福度+13';
  } else if (structure === 'hospital') {
    benefit = nextLevel === 2 ? '医療幸福度 +15 · 効果範囲拡大' : '高度医療 +22 · 広域カバー';
  } else {
    benefit = `施設性能・効果範囲を Lv.${nextLevel} へ強化`;
  }

  return { cost, benefit };
}

export function getRoadCostForElevation(elevation: RoadElevation, embedUtilities = false): number {
  const base = elevation === 2 ? 75 : elevation === 1 ? 55 : TOOL_SPECS.road.cost;
  return base + (embedUtilities ? ROAD_UTILITY_EMBED_COST : 0);
}

export function getRoadUpkeepForElevation(elevation: RoadElevation): number {
  return elevation === 2 ? 4 : elevation === 1 ? 3 : TOOL_SPECS.road.upkeep;
}

export interface GridCoord {
  x: number;
  z: number;
}

export function inBounds(x: number, z: number): boolean {
  return x >= 0 && x < GRID_SIZE && z >= 0 && z < GRID_SIZE;
}

export function gridToWorldCenter(x: number, z: number): { wx: number; wz: number } {
  const half = (GRID_SIZE * TILE_SIZE) / 2;
  return {
    wx: x * TILE_SIZE - half + TILE_SIZE / 2,
    wz: z * TILE_SIZE - half + TILE_SIZE / 2,
  };
}

export function worldToGrid(wx: number, wz: number): GridCoord | null {
  const half = (GRID_SIZE * TILE_SIZE) / 2;
  const x = Math.floor((wx + half) / TILE_SIZE);
  const z = Math.floor((wz + half) / TILE_SIZE);
  if (!inBounds(x, z)) return null;
  return { x, z };
}

export function getSectorForTile(x: number, z: number): { sx: number; sz: number } {
  return {
    sx: Math.max(0, Math.min(SECTOR_COUNT - 1, Math.floor(x / SECTOR_SIZE))),
    sz: Math.max(0, Math.min(SECTOR_COUNT - 1, Math.floor(z / SECTOR_SIZE))),
  };
}

export function isTileUnlocked(state: CityState, x: number, z: number): boolean {
  if (!inBounds(x, z)) return false;
  const { sx, sz } = getSectorForTile(x, z);
  return Boolean(state.unlockedSectors?.[sz]?.[sx]);
}

export function isSectorPurchasable(state: CityState, sx: number, sz: number): boolean {
  if (sx < 0 || sx >= SECTOR_COUNT || sz < 0 || sz >= SECTOR_COUNT) return false;
  if (state.unlockedSectors[sz]?.[sx]) return false;
  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  return dirs.some(([dx, dz]) => {
    const nx = sx + dx;
    const nz = sz + dz;
    return nx >= 0 && nx < SECTOR_COUNT && nz >= 0 && nz < SECTOR_COUNT && Boolean(state.unlockedSectors[nz]?.[nx]);
  });
}

export function getSectorPurchaseCost(sx: number, sz: number): number {
  const isCorner = sx !== 1 && sz !== 1;
  return isCorner ? 3500 : 2500;
}

export function unlockCitySector(state: CityState, sx: number, sz: number): { unlocked: boolean; cost: number; reason?: string } {
  if (!isSectorPurchasable(state, sx, sz)) {
    return { unlocked: false, cost: 0, reason: '開放済みのエリアに隣接する区画を選択してください' };
  }
  const cost = getSectorPurchaseCost(sx, sz);
  if (state.funds < cost) {
    return { unlocked: false, cost, reason: `エリア購入資金が不足しています（必要: $${cost.toLocaleString()}）` };
  }
  state.unlockedSectors[sz][sx] = true;
  state.funds -= cost;
  state.terrainRevision += 1;
  state.revision += 1;
  return { unlocked: true, cost };
}

export function generateInitialTerrainHeight(x: number, z: number): number {
  // Starter center sector (12..23, 12..23) stays gently flat (0.0..0.32m) for intuitive building
  const inStarter = x >= 12 && x <= 23 && z >= 12 && z <= 23;

  // Scenic winding river valley along the West outer sectors (x around 6..9)
  const riverCenterX = 7.4 + Math.sin(z * 0.22) * 1.45;
  const riverDist = Math.abs(x - riverCenterX);
  let riverCarve = 0;
  if (riverDist < 2.6) {
    const t = 1 - riverDist / 2.6;
    riverCarve = -1.75 * t * t;
  }

  // Rolling hills on East and North-East outer sectors
  let hillRise = 0;
  if (!inStarter) {
    const eastSlope = Math.max(0, (x - 24.5) / 10);
    const northSlope = Math.max(0, (10.5 - z) / 10);
    const southSlope = Math.max(0, (z - 25.5) / 10);
    const undulation = 0.65 + 0.35 * Math.sin(x * 0.35 + z * 0.25);
    hillRise = (eastSlope * 2.8 + northSlope * 1.5 + southSlope * 1.2) * undulation;
    if (x >= 26 && z <= 12) {
      hillRise += 0.9;
    }
  }

  const micro = Math.sin(x * 0.45) * Math.cos(z * 0.4) * 0.14;
  const raw = inStarter ? Math.max(0, micro + 0.12) : riverCarve + hillRise + micro;
  return Number(Math.max(-1.8, Math.min(5.2, raw)).toFixed(2));
}

export function isWaterTile(tile: TileState): boolean {
  return tile.terrainHeight <= WATER_LEVEL;
}

function createEmptyTile(x: number, z: number): TileState {
  const terrainHeight = generateInitialTerrainHeight(x, z);
  return {
    x,
    z,
    terrainHeight,
    treeDensity: terrainHeight <= WATER_LEVEL ? 0 : 1,
    zone: null,
    structure: 'none',
    level: 0,
    variant: (x * 7 + z * 13) % 4,
    roadMask: 0,
    elevatedRoad: null,
    hasWaterPipe: false,
    hasPowerCable: false,
    hasRoadAccess: false,
    connectedToPowerGrid: false,
    connectedToWaterGrid: false,
    hasPower: false,
    hasWater: false,
    ruined: false,
    unservicedDays: 0,
    upgradeProgress: 0,
    landValue: 40,
    pollution: 0,
    trafficLoad: 0,
    congested: false,
    happiness: 75,
    occupants: 0,
  };
}

export function createInitialCityState(cityName = 'アオゾラ市'): CityState {
  const grid: TileState[][] = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    const row: TileState[] = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      row.push(createEmptyTile(x, z));
    }
    grid.push(row);
  }

  const unlockedSectors: boolean[][] = Array.from({ length: SECTOR_COUNT }, (_, sz) =>
    Array.from({ length: SECTOR_COUNT }, (_, sx) => sx === 1 && sz === 1),
  );

  const state: CityState = {
    cityName,
    day: 1,
    hour: 8,
    funds: INITIAL_FUNDS,
    grid,
    unlockedSectors,
    taxRates: { ...DEFAULT_TAX_RATES },
    ordinances: { ...DEFAULT_ORDINANCES },
    loanBalance: 0,
    achievedMilestones: [],
    rci: { residential: 65, commercial: 35, industrial: 55 },
    metrics: {
      population: 0,
      jobs: 0,
      commercialJobs: 0,
      industrialJobs: 0,
      happiness: 78,
      powerProduced: 0,
      powerConsumed: 0,
      waterProduced: 0,
      waterConsumed: 0,
      wasteProduced: 0,
      wasteCapacity: 0,
      dailyTaxIncome: 0,
      dailyUpkeep: 0,
      dailyNetIncome: 0,
      congestedRoads: 0,
      ruinedBuildings: 0,
    },
    activeCarRoutes: [],
    revision: 1,
    terrainRevision: 1,
  };

  recomputeCityNetworksAndMetrics(state);
  return state;
}

/**
 * Creates a vibrant starter town + West river bridge exclusively for the Title Screen live camera tour.
 */
export function createTitleShowcaseState(): CityState {
  const state = createInitialCityState('ポート・スカイライン');
  for (let sz = 0; sz < SECTOR_COUNT; sz++) {
    for (let sx = 0; sx < SECTOR_COUNT; sx++) {
      state.unlockedSectors[sz][sx] = true;
    }
  }

  const buildRoad = (x1: number, z1: number, x2: number, z2: number) => {
    const line = computeLinePath({ x: x1, z: z1 }, { x: x2, z: z2 });
    for (const c of line) {
      const t = state.grid[c.z][c.x];
      if (!isWaterTile(t)) {
        t.structure = 'road';
      }
      t.hasWaterPipe = true;
      t.hasPowerCable = true;
    }
  };

  // Main avenue & loop centered inside sector (12..23, 12..23)
  buildRoad(12, 18, 23, 18);
  buildRoad(15, 13, 15, 22);
  buildRoad(20, 13, 20, 22);
  buildRoad(15, 13, 20, 13);
  buildRoad(15, 22, 20, 22);

  // Utilities & Civic
  const setUtil = (x: number, z: number, structure: StructureType) => {
    const t = state.grid[z][x];
    t.structure = structure;
    t.level = 1;
    t.hasWaterPipe = true;
    t.hasPowerCable = true;
  };
  setUtil(13, 12, 'wind_turbine');
  setUtil(14, 12, 'water_tower');
  // Connect utility outpost to avenue
  buildRoad(13, 13, 15, 13);

  setUtil(17, 17, 'fountain_plaza');
  setUtil(18, 17, 'park_small');
  setUtil(17, 19, 'police_station');
  setUtil(18, 19, 'fire_station');

  // Residential neighborhood (dense urban core feeding central avenue traffic)
  const resCoords: Array<[number, number, 1 | 2 | 3]> = [
    [16, 14, 2], [17, 14, 3], [18, 14, 3], [19, 14, 3],
    [14, 14, 2], [14, 15, 3], [14, 16, 3], [14, 17, 2],
    [16, 15, 3], [19, 15, 3],
    [16, 16, 3], [17, 16, 3], [18, 16, 2], [19, 16, 3],
    [16, 17, 2], [19, 17, 2], [21, 15, 3], [21, 16, 2],
  ];
  for (const [x, z, lvl] of resCoords) {
    const t = state.grid[z][x];
    t.zone = 'residential';
    t.structure = 'residential';
    t.level = lvl;
  }

  // Commercial center
  const comCoords: Array<[number, number, 1 | 2 | 3]> = [
    [16, 19, 2], [17, 21, 3], [18, 21, 3], [19, 19, 2],
    [16, 21, 2], [19, 21, 2],
  ];
  for (const [x, z, lvl] of comCoords) {
    const t = state.grid[z][x];
    t.zone = 'commercial';
    t.structure = 'commercial';
    t.level = lvl;
  }

  // Industrial district on west edge
  const indCoords: Array<[number, number, 1 | 2 | 3]> = [
    [12, 19, 2], [13, 19, 3], [12, 20, 1], [13, 20, 2],
  ];
  for (const [x, z, lvl] of indCoords) {
    const t = state.grid[z][x];
    t.zone = 'industrial';
    t.structure = 'industrial';
    t.level = lvl;
  }

  // Elevated highway overpass & river bridge crossing west river + ground avenues at z=20
  state.grid[22][20].structure = 'road';
  state.grid[18][22].structure = 'road';
  for (let x = 4; x <= 14; x++) {
    state.grid[20][x].hasWaterPipe = true;
    state.grid[20][x].hasPowerCable = true;
  }
  state.grid[20][4].structure = 'road';
  state.grid[20][5].elevatedRoad = {
    elevation: 1,
    mask: 0,
    neighborHeights: [-1, -1, -1, -1],
    trafficLoad: 0,
    congested: false,
    connectedToPowerGrid: false,
    connectedToWaterGrid: false,
  };
  for (let x = 6; x <= 21; x++) {
    state.grid[20][x].elevatedRoad = {
      elevation: 2,
      mask: 0,
      neighborHeights: [-1, -1, -1, -1],
      trafficLoad: 0,
      congested: false,
      connectedToPowerGrid: false,
      connectedToWaterGrid: false,
    };
  }
  state.grid[20][22].elevatedRoad = {
    elevation: 1,
    mask: 0,
    neighborHeights: [-1, -1, -1, -1],
    trafficLoad: 0,
    congested: false,
    connectedToPowerGrid: false,
    connectedToWaterGrid: false,
  };
  state.grid[19][22].structure = 'road';
  state.grid[18][22].structure = 'road';

  updateTrafficAndRoutes(state);
  recomputeCityNetworksAndMetrics(state);
  return state;
}

const DIRS: GridCoord[] = [
  { x: 0, z: -1 }, // 1: North
  { x: 1, z: 0 },  // 2: East
  { x: 0, z: 1 },  // 4: South
  { x: -1, z: 0 }, // 8: West
];

export function computeRoadMask(grid: TileState[][], x: number, z: number): number {
  if (!inBounds(x, z) || grid[z][x].structure !== 'road') return 0;
  const selfHasOverpass = grid[z][x].elevatedRoad !== null;
  let mask = 0;
  for (let i = 0; i < DIRS.length; i++) {
    const nx = x + DIRS[i].x;
    const nz = z + DIRS[i].z;
    if (!inBounds(nx, nz)) continue;
    const n = grid[nz][nx];
    if (n.structure === 'road' || (!selfHasOverpass && n.elevatedRoad && n.elevatedRoad.elevation === 1)) {
      mask |= 1 << i;
    }
  }
  return mask;
}

export function computeElevatedRoadMask(
  grid: TileState[][],
  x: number,
  z: number,
): { mask: number; neighborHeights: [number, number, number, number] } {
  const tile = grid[z][x];
  const neighborHeights: [number, number, number, number] = [-1, -1, -1, -1];
  if (!inBounds(x, z) || !tile.elevatedRoad) {
    return { mask: 0, neighborHeights };
  }
  const h = tile.elevatedRoad.elevation;
  let mask = 0;
  for (let i = 0; i < DIRS.length; i++) {
    const nx = x + DIRS[i].x;
    const nz = z + DIRS[i].z;
    if (!inBounds(nx, nz)) continue;
    const n = grid[nz][nx];
    if (n.elevatedRoad && Math.abs(h - n.elevatedRoad.elevation) <= 1) {
      mask |= 1 << i;
      neighborHeights[i] = n.elevatedRoad.elevation;
    } else if (h === 1 && n.structure === 'road' && n.elevatedRoad === null) {
      mask |= 1 << i;
      neighborHeights[i] = 0;
    }
  }
  return { mask, neighborHeights };
}

export function computeLinePath(start: GridCoord, end: GridCoord): GridCoord[] {
  const sx = Math.round(start.x);
  const sz = Math.round(start.z);
  const ex = Math.round(end.x);
  const ez = Math.round(end.z);
  const path: GridCoord[] = [];
  const dx = ex - sx;
  const dz = ez - sz;
  if (Math.abs(dx) >= Math.abs(dz)) {
    const stepX = dx >= 0 ? 1 : -1;
    const countX = Math.min(GRID_SIZE * 2, Math.abs(dx));
    for (let i = 0; i <= countX; i++) {
      const x = sx + i * stepX;
      if (inBounds(x, sz)) path.push({ x, z: sz });
    }
    const stepZ = dz >= 0 ? 1 : -1;
    const countZ = Math.min(GRID_SIZE * 2, Math.abs(dz));
    for (let i = 1; i <= countZ; i++) {
      const z = sz + i * stepZ;
      if (inBounds(ex, z)) path.push({ x: ex, z });
    }
  } else {
    const stepZ = dz >= 0 ? 1 : -1;
    const countZ = Math.min(GRID_SIZE * 2, Math.abs(dz));
    for (let i = 0; i <= countZ; i++) {
      const z = sz + i * stepZ;
      if (inBounds(sx, z)) path.push({ x: sx, z });
    }
    const stepX = dx >= 0 ? 1 : -1;
    const countX = Math.min(GRID_SIZE * 2, Math.abs(dx));
    for (let i = 1; i <= countX; i++) {
      const x = sx + i * stepX;
      if (inBounds(x, ez)) path.push({ x, z: ez });
    }
  }
  return path;
}

export function computeRectCoords(start: GridCoord, end: GridCoord): GridCoord[] {
  const minX = Math.max(0, Math.min(start.x, end.x));
  const maxX = Math.min(GRID_SIZE - 1, Math.max(start.x, end.x));
  const minZ = Math.max(0, Math.min(start.z, end.z));
  const maxZ = Math.min(GRID_SIZE - 1, Math.max(start.z, end.z));
  const coords: GridCoord[] = [];
  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      coords.push({ x, z });
    }
  }
  return coords;
}

export function getStructureRefund(tile: TileState): number {
  if (tile.elevatedRoad) {
    return Math.floor(getRoadCostForElevation(tile.elevatedRoad.elevation) * 0.5);
  }
  if (tile.structure === 'road') return Math.floor(TOOL_SPECS.road.cost * 0.5);
  if (tile.structure === 'residential') return Math.floor(TOOL_SPECS.zone_residential.cost * 0.5);
  if (tile.structure === 'commercial') return Math.floor(TOOL_SPECS.zone_commercial.cost * 0.5);
  if (tile.structure === 'industrial') return Math.floor(TOOL_SPECS.zone_industrial.cost * 0.5);
  if (tile.structure !== 'none') {
    const spec = TOOL_SPECS[tile.structure as ToolId];
    if (!spec) return 0;
    let totalInvested = spec.cost;
    if (isUpgradeableFacility(tile.structure)) {
      if (tile.level >= 2) {
        totalInvested += getFacilityUpgradeInfo(tile.structure, 1)?.cost ?? 0;
      }
      if (tile.level >= 3) {
        totalInvested += getFacilityUpgradeInfo(tile.structure, 2)?.cost ?? 0;
      }
    }
    return Math.floor(totalInvested * 0.6);
  }
  if (tile.zone) {
    return 10;
  }
  if (tile.hasWaterPipe || tile.hasPowerCable) {
    return (tile.hasWaterPipe ? 4 : 0) + (tile.hasPowerCable ? 4 : 0);
  }
  return 0;
}

export function previewToolCost(
  state: CityState,
  tool: ToolId,
  coords: GridCoord[],
  roadElevation: RoadElevation = 0,
  embedUtilities = false,
): { totalCost: number; refund: number; validCount: number } {
  const spec = TOOL_SPECS[tool];
  let totalCost = 0;
  let refund = 0;
  let validCount = 0;

  if (tool === 'expand_area') {
    if (coords.length > 0 && inBounds(coords[0].x, coords[0].z)) {
      const { sx, sz } = getSectorForTile(coords[0].x, coords[0].z);
      if (isSectorPurchasable(state, sx, sz)) {
        return { totalCost: getSectorPurchaseCost(sx, sz), refund: 0, validCount: 1 };
      }
    }
    return { totalCost: 0, refund: 0, validCount: 0 };
  }

  const baseHeight =
    coords.length > 0 && inBounds(coords[0].x, coords[0].z) ? state.grid[coords[0].z][coords[0].x].terrainHeight : 0;

  for (const { x, z } of coords) {
    if (!inBounds(x, z) || !isTileUnlocked(state, x, z)) continue;
    const tile = state.grid[z][x];

    if (tool === 'road') {
      if (roadElevation === 0) {
        if (!isWaterTile(tile) && tile.structure === 'none' && tile.zone === null) {
          totalCost += getRoadCostForElevation(0, embedUtilities);
          validCount++;
        }
      } else {
        // Elevated bridges (+5m / +10m) can pass over ground roads OR water channels
        const canPlaceElevated =
          (tile.structure === 'none' || tile.structure === 'road') &&
          tile.elevatedRoad?.elevation !== roadElevation;
        if (canPlaceElevated) {
          const needsEmbed = embedUtilities && (!tile.hasWaterPipe || !tile.hasPowerCable);
          totalCost += getRoadCostForElevation(roadElevation, needsEmbed);
          validCount++;
        }
      }
    } else if (tool === 'water_pipe') {
      if (!tile.hasWaterPipe) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'power_cable') {
      if (!tile.hasPowerCable) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'zone_residential' || tool === 'zone_commercial' || tool === 'zone_industrial') {
      const targetZone: ZoneType =
        tool === 'zone_residential' ? 'residential' : tool === 'zone_commercial' ? 'commercial' : 'industrial';
      if (!isWaterTile(tile) && tile.structure === 'none' && tile.elevatedRoad === null && tile.zone !== targetZone) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'dezone') {
      if (tile.zone !== null && tile.structure === 'none') {
        validCount++;
      }
    } else if (tool === 'terrain_raise') {
      if (tile.structure === 'none' && tile.zone === null && tile.elevatedRoad === null && tile.terrainHeight < 5.2) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'terrain_lower') {
      if (tile.structure === 'none' && tile.zone === null && tile.elevatedRoad === null && tile.terrainHeight > -1.8) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'terrain_level') {
      if (
        tile.structure === 'none' &&
        tile.zone === null &&
        tile.elevatedRoad === null &&
        Math.abs(tile.terrainHeight - baseHeight) > 0.04
      ) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'plant_tree') {
      if (
        !isWaterTile(tile) &&
        tile.structure === 'none' &&
        tile.zone === null &&
        tile.elevatedRoad === null &&
        tile.treeDensity < 2
      ) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'bulldoze') {
      if (
        tile.elevatedRoad !== null ||
        tile.structure !== 'none' ||
        tile.zone !== null ||
        tile.hasWaterPipe ||
        tile.hasPowerCable
      ) {
        totalCost += spec.cost;
        refund += getStructureRefund(tile);
        validCount++;
      }
    } else if (tool !== 'inspect') {
      if (!isWaterTile(tile) && tile.structure === 'none' && tile.elevatedRoad === null) {
        totalCost += spec.cost;
        validCount++;
      }
    }
  }

  return { totalCost, refund, validCount };
}

export interface ApplyToolResult {
  applied: boolean;
  netCost: number;
  reason?: string;
}

export function applyToolOnTiles(
  state: CityState,
  tool: ToolId,
  coords: GridCoord[],
  roadElevation: RoadElevation = 0,
  embedUtilities = false,
): ApplyToolResult {
  if (tool === 'inspect' || coords.length === 0) {
    return { applied: false, netCost: 0 };
  }

  if (tool === 'expand_area') {
    const c = coords[0];
    if (!inBounds(c.x, c.z)) return { applied: false, netCost: 0 };
    const { sx, sz } = getSectorForTile(c.x, c.z);
    const res = unlockCitySector(state, sx, sz);
    return { applied: res.unlocked, netCost: res.cost, reason: res.reason };
  }

  const allLocked = coords.every((c) => inBounds(c.x, c.z) && !isTileUnlocked(state, c.x, c.z));
  if (allLocked) {
    return { applied: false, netCost: 0, reason: '未開放エリアです（「拡張」タブで購入してください）' };
  }

  const preview = previewToolCost(state, tool, coords, roadElevation, embedUtilities);
  if (preview.validCount === 0) {
    const hitWater = coords.some((c) => inBounds(c.x, c.z) && isWaterTile(state.grid[c.z][c.x]));
    return {
      applied: false,
      netCost: 0,
      reason: hitWater
        ? '水上には地上建設できません（+10m高架橋または水道管をご使用ください）'
        : '設置可能なマスがありません',
    };
  }

  const netCost = preview.totalCost - preview.refund;
  if (netCost > state.funds) {
    return { applied: false, netCost, reason: '資金が不足しています' };
  }

  const spec = TOOL_SPECS[tool];
  let changed = false;
  let terrainChanged = false;
  const baseHeight = inBounds(coords[0].x, coords[0].z) ? state.grid[coords[0].z][coords[0].x].terrainHeight : 0;

  for (const { x, z } of coords) {
    if (!inBounds(x, z) || !isTileUnlocked(state, x, z)) continue;
    const tile = state.grid[z][x];

    if (tool === 'road') {
      if (roadElevation === 0) {
        if (!isWaterTile(tile) && tile.structure === 'none' && tile.zone === null) {
          tile.structure = 'road';
          tile.level = 0;
          tile.ruined = false;
          if (embedUtilities) {
            tile.hasWaterPipe = true;
            tile.hasPowerCable = true;
          }
          changed = true;
        }
      } else {
        if (
          (tile.structure === 'none' || tile.structure === 'road') &&
          tile.elevatedRoad?.elevation !== roadElevation
        ) {
          if (tile.structure === 'none') {
            tile.zone = null;
          }
          tile.elevatedRoad = {
            elevation: roadElevation,
            mask: 0,
            neighborHeights: [-1, -1, -1, -1],
            trafficLoad: 0,
            congested: false,
            connectedToPowerGrid: false,
            connectedToWaterGrid: false,
          };
          if (embedUtilities) {
            tile.hasWaterPipe = true;
            tile.hasPowerCable = true;
          }
          changed = true;
        }
      }
    } else if (tool === 'water_pipe') {
      if (!tile.hasWaterPipe) {
        tile.hasWaterPipe = true;
        changed = true;
      }
    } else if (tool === 'power_cable') {
      if (!tile.hasPowerCable) {
        tile.hasPowerCable = true;
        changed = true;
      }
    } else if (tool === 'zone_residential' || tool === 'zone_commercial' || tool === 'zone_industrial') {
      const targetZone: ZoneType =
        tool === 'zone_residential' ? 'residential' : tool === 'zone_commercial' ? 'commercial' : 'industrial';
      if (!isWaterTile(tile) && tile.structure === 'none' && tile.elevatedRoad === null && tile.zone !== targetZone) {
        tile.zone = targetZone;
        changed = true;
      }
    } else if (tool === 'dezone') {
      if (tile.zone !== null && tile.structure === 'none') {
        tile.zone = null;
        changed = true;
      }
    } else if (tool === 'terrain_raise') {
      if (tile.structure === 'none' && tile.zone === null && tile.elevatedRoad === null && tile.terrainHeight < 5.2) {
        tile.terrainHeight = Number(Math.min(5.2, tile.terrainHeight + 0.8).toFixed(2));
        if (!isWaterTile(tile) && tile.treeDensity === 0) tile.treeDensity = 1;
        changed = true;
        terrainChanged = true;
      }
    } else if (tool === 'terrain_lower') {
      if (tile.structure === 'none' && tile.zone === null && tile.elevatedRoad === null && tile.terrainHeight > -1.8) {
        tile.terrainHeight = Number(Math.max(-1.8, tile.terrainHeight - 0.8).toFixed(2));
        if (isWaterTile(tile)) tile.treeDensity = 0;
        changed = true;
        terrainChanged = true;
      }
    } else if (tool === 'terrain_level') {
      if (
        tile.structure === 'none' &&
        tile.zone === null &&
        tile.elevatedRoad === null &&
        Math.abs(tile.terrainHeight - baseHeight) > 0.04
      ) {
        tile.terrainHeight = baseHeight;
        tile.treeDensity = isWaterTile(tile) ? 0 : tile.treeDensity || 1;
        changed = true;
        terrainChanged = true;
      }
    } else if (tool === 'plant_tree') {
      if (
        !isWaterTile(tile) &&
        tile.structure === 'none' &&
        tile.zone === null &&
        tile.elevatedRoad === null &&
        tile.treeDensity < 2
      ) {
        tile.treeDensity = 2;
        changed = true;
      }
    } else if (tool === 'bulldoze') {
      if (tile.elevatedRoad !== null) {
        tile.elevatedRoad = null;
        changed = true;
      } else if (tile.structure !== 'none' || tile.zone !== null) {
        tile.structure = 'none';
        tile.zone = null;
        tile.level = 0;
        tile.ruined = false;
        tile.unservicedDays = 0;
        tile.upgradeProgress = 0;
        tile.occupants = 0;
        tile.trafficLoad = 0;
        tile.congested = false;
        changed = true;
      } else if (tile.hasWaterPipe || tile.hasPowerCable) {
        tile.hasWaterPipe = false;
        tile.hasPowerCable = false;
        changed = true;
      }
    } else {
      if (!isWaterTile(tile) && tile.structure === 'none' && tile.elevatedRoad === null) {
        tile.zone = null;
        tile.structure = tool as StructureType;
        tile.level = 1;
        tile.ruined = false;
        tile.unservicedDays = 0;
        tile.upgradeProgress = 0;
        if (tool === 'wind_turbine' || tool === 'solar_plant' || tool === 'coal_plant' || tool === 'garbage_dump') {
          tile.hasPowerCable = true;
        } else if (tool === 'water_tower' || tool === 'sewage_plant') {
          tile.hasWaterPipe = true;
        }
        changed = true;
      }
    }
  }

  if (changed) {
    state.funds -= netCost;
    state.revision++;
    if (terrainChanged) {
      state.terrainRevision++;
    }
    recomputeCityNetworksAndMetrics(state);
    if (spec.category === 'road' || tool === 'bulldoze') {
      updateTrafficAndRoutes(state);
    }
  }

  return { applied: changed, netCost };
}

function getBuildingPowerUse(tile: TileState, ecoDiscount = 1): number {
  if (tile.structure === 'none' || tile.structure === 'road' || tile.ruined) return 0;
  let base = 0;
  if (tile.structure === 'residential') base = TOOL_SPECS.zone_residential.powerUse * tile.level;
  else if (tile.structure === 'commercial') base = TOOL_SPECS.zone_commercial.powerUse * tile.level;
  else if (tile.structure === 'industrial') base = TOOL_SPECS.zone_industrial.powerUse * tile.level;
  else {
    const spec = TOOL_SPECS[tile.structure as ToolId];
    base = spec ? spec.powerUse : 0;
  }
  return Math.round(base * ecoDiscount);
}

function getBuildingWaterUse(tile: TileState, ecoDiscount = 1): number {
  if (tile.structure === 'none' || tile.structure === 'road' || tile.ruined) return 0;
  let base = 0;
  if (tile.structure === 'residential') base = TOOL_SPECS.zone_residential.waterUse * tile.level;
  else if (tile.structure === 'commercial') base = TOOL_SPECS.zone_commercial.waterUse * tile.level;
  else if (tile.structure === 'industrial') base = TOOL_SPECS.zone_industrial.waterUse * tile.level;
  else {
    const spec = TOOL_SPECS[tile.structure as ToolId];
    base = spec ? spec.waterUse : 0;
  }
  return Math.round(base * ecoDiscount);
}

function getOccupantsForBuilding(structure: StructureType, level: 0 | 1 | 2 | 3, ruined: boolean): number {
  if (ruined || level === 0) return 0;
  if (structure === 'residential') {
    return level === 1 ? 8 : level === 2 ? 28 : 72;
  }
  if (structure === 'commercial') {
    return level === 1 ? 6 : level === 2 ? 22 : 58;
  }
  if (structure === 'industrial') {
    return level === 1 ? 10 : level === 2 ? 26 : 60;
  }
  return 0;
}

export function recomputeCityNetworksAndMetrics(state: CityState): void {
  const { grid } = state;

  // 1. Update road masks and clear transient network flags
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      tile.roadMask = computeRoadMask(grid, x, z);
      if (tile.elevatedRoad) {
        const elevInfo = computeElevatedRoadMask(grid, x, z);
        tile.elevatedRoad.mask = elevInfo.mask;
        tile.elevatedRoad.neighborHeights = elevInfo.neighborHeights;
        tile.elevatedRoad.connectedToPowerGrid = false;
        tile.elevatedRoad.connectedToWaterGrid = false;
      }
      tile.hasRoadAccess = false;
      tile.connectedToPowerGrid = false;
      tile.connectedToWaterGrid = false;
      tile.hasPower = false;
      tile.hasWater = false;
      tile.landValue = 40;
      tile.pollution = 0;

      if (tile.structure !== 'road' && tile.structure !== 'none') {
        for (const d of DIRS) {
          const nx = x + d.x;
          const nz = z + d.z;
          if (inBounds(nx, nz) && grid[nz][nx].structure === 'road') {
            tile.hasRoadAccess = true;
            break;
          }
        }
      } else if (tile.zone && tile.structure === 'none') {
        for (const d of DIRS) {
          const nx = x + d.x;
          const nz = z + d.z;
          if (inBounds(nx, nz) && grid[nz][nx].structure === 'road') {
            tile.hasRoadAccess = true;
            break;
          }
        }
      }
    }
  }

  // 2. Underground Pipe & Cable Network BFS
  // Water propagates through tiles with hasWaterPipe=true (whether embedded in roads, bridges, or open terrain),
  // and supplies orthogonally adjacent buildings/zones.
  // Power propagates through tiles with hasPowerCable=true, supplying adjacent buildings/zones.
  const powerQueue: GridCoord[] = [];
  const waterQueue: GridCoord[] = [];
  let powerProduced = 0;
  let waterProduced = 0;

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      const lvl = Math.max(1, Math.min(3, tile.level || 1)) as 1 | 2 | 3;
      if (
        tile.structure === 'wind_turbine' ||
        tile.structure === 'solar_plant' ||
        tile.structure === 'coal_plant' ||
        tile.structure === 'garbage_dump'
      ) {
        powerProduced += Math.round(TOOL_SPECS[tile.structure].powerOutput * FACILITY_OUTPUT_MULT[lvl]);
        tile.hasPowerCable = true;
        tile.connectedToPowerGrid = true;
        powerQueue.push({ x, z });
      } else if (tile.structure === 'water_tower' || tile.structure === 'sewage_plant') {
        waterProduced += Math.round(TOOL_SPECS[tile.structure].waterOutput * FACILITY_OUTPUT_MULT[lvl]);
        tile.hasWaterPipe = true;
        tile.connectedToWaterGrid = true;
        waterQueue.push({ x, z });
      }
    }
  }

  const bfsConduit = (
    queue: GridCoord[],
    conduitField: 'hasPowerCable' | 'hasWaterPipe',
    gridFlag: 'connectedToPowerGrid' | 'connectedToWaterGrid',
  ) => {
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      for (const d of DIRS) {
        const nx = cur.x + d.x;
        const nz = cur.z + d.z;
        if (!inBounds(nx, nz)) continue;
        const nt = grid[nz][nx];

        if (nt[conduitField] && !nt[gridFlag]) {
          nt[gridFlag] = true;
          if (nt.elevatedRoad) nt.elevatedRoad[gridFlag] = true;
          queue.push({ x: nx, z: nz });
        }

        // Adjacent buildings or zoned parcels receive supply from adjacent connected pipe/cable
        if ((nt.structure !== 'none' && nt.structure !== 'road') || nt.zone !== null) {
          nt[gridFlag] = true;
        }
      }
    }
  };

  bfsConduit(powerQueue, 'hasPowerCable', 'connectedToPowerGrid');
  bfsConduit(waterQueue, 'hasWaterPipe', 'connectedToWaterGrid');

  // 3. Tally consumption and determine actual supply (Capacity > Consumption)
  const ordinances = state.ordinances ?? DEFAULT_ORDINANCES;
  const taxRates = state.taxRates ?? DEFAULT_TAX_RATES;
  const ecoDiscount = ordinances.ecoConservation ? 0.85 : 1;

  let powerConsumed = 0;
  let waterConsumed = 0;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      powerConsumed += getBuildingPowerUse(tile, ecoDiscount);
      waterConsumed += getBuildingWaterUse(tile, ecoDiscount);
    }
  }

  const powerSurplusOk = powerProduced > powerConsumed;
  const waterSurplusOk = waterProduced > waterConsumed;

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      tile.hasPower = tile.connectedToPowerGrid && powerSurplusOk;
      tile.hasWater = tile.connectedToWaterGrid && waterSurplusOk;
    }
  }

  // 4. Land value & pollution field (plus scenic water/elevation/forest bonus!)
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (tile.treeDensity === 2) {
        tile.landValue += 8;
      }
      if (tile.terrainHeight > 0.8) {
        tile.landValue += Math.min(10, Math.round((tile.terrainHeight - 0.8) * 3));
      }
      // Waterfront scenic boost within 2 tiles of river water
      let nearWater = false;
      for (let dz = -2; dz <= 2 && !nearWater; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (inBounds(x + dx, z + dz) && isWaterTile(grid[z + dz][x + dx])) {
            nearWater = true;
            break;
          }
        }
      }
      if (nearWater) tile.landValue += 12;
    }
  }

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const src = grid[z][x];
      if (src.structure === 'none' || src.structure === 'road' || src.ruined) continue;

      let spec: { landValueBoost: number; landValueRadius: number; pollution: number; pollutionRadius: number } | null =
        null;
      if (src.structure === 'industrial') {
        spec = {
          landValueBoost: 0,
          landValueRadius: 0,
          pollution: TOOL_SPECS.zone_industrial.pollution + (src.level - 1) * 14,
          pollutionRadius: TOOL_SPECS.zone_industrial.pollutionRadius + (src.level === 3 ? 1 : 0),
        };
      } else if (src.structure === 'commercial') {
        spec = TOOL_SPECS.zone_commercial;
      } else if (src.structure !== 'residential') {
        const raw = TOOL_SPECS[src.structure as ToolId];
        if (raw) {
          const lvl = Math.max(1, Math.min(3, src.level || 1)) as 1 | 2 | 3;
          const effMult = FACILITY_EFFECT_MULT[lvl];
          const extraRad = lvl === 3 ? 2 : lvl === 2 ? 1 : 0;
          const cleanScrubber = (src.structure === 'coal_plant' || src.structure === 'garbage_dump') && lvl === 3 ? 0.78 : 1;
          spec = {
            landValueBoost: Math.round(raw.landValueBoost * effMult),
            landValueRadius: raw.landValueRadius > 0 ? raw.landValueRadius + extraRad : 0,
            pollution:
              raw.pollution < 0
                ? Math.round(raw.pollution * effMult)
                : Math.round(raw.pollution * cleanScrubber),
            pollutionRadius: raw.pollutionRadius > 0 ? raw.pollutionRadius + (raw.pollution < 0 ? extraRad : 0) : 0,
          };
        }
      }

      if (!spec) continue;

      const maxR = Math.max(spec.landValueRadius, spec.pollutionRadius);
      for (let dz = -maxR; dz <= maxR; dz++) {
        for (let dx = -maxR; dx <= maxR; dx++) {
          const tx = x + dx;
          const tz = z + dz;
          if (!inBounds(tx, tz)) continue;
          const dist = Math.hypot(dx, dz);
          const target = grid[tz][tx];

          if (spec.landValueBoost !== 0 && dist <= spec.landValueRadius) {
            const factor = 1 - dist / (spec.landValueRadius + 1);
            target.landValue += spec.landValueBoost * factor;
          }
          if (spec.pollution !== 0 && dist <= spec.pollutionRadius) {
            const factor = 1 - dist / (spec.pollutionRadius + 1);
            target.pollution += spec.pollution * factor;
          }
        }
      }
    }
  }

  // Apply congestion & pollution impact on land value and happiness
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      let adjCongestion = 0;
      for (const d of DIRS) {
        const nx = x + d.x;
        const nz = z + d.z;
        if (inBounds(nx, nz) && grid[nz][nx].structure === 'road') {
          adjCongestion = Math.max(adjCongestion, grid[nz][nx].trafficLoad);
        }
      }
      tile.pollution = Math.max(
        0,
        Math.min(100, Math.round(tile.pollution * (ordinances.ecoConservation ? 0.8 : 1))),
      );
      const beautyBonus = ordinances.beautification ? 8 : 0;
      tile.landValue = Math.max(
        5,
        Math.min(100, Math.round(tile.landValue + beautyBonus - tile.pollution * 0.75 - (adjCongestion > 65 ? 12 : 0))),
      );
    }
  }

  // Track civic health, education, sewage & waste coverage
  const hospitals: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const schools: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const sewagePlants: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  let wasteCapacity = 0;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      const lvl = Math.max(1, Math.min(3, t.level || 1)) as 1 | 2 | 3;
      if (t.ruined) continue;
      if (t.structure === 'garbage_dump') {
        wasteCapacity += lvl === 1 ? 160 : lvl === 2 ? 350 : 640;
      } else if (t.structure === 'recycling_center' && t.hasPower && t.hasWater) {
        wasteCapacity += lvl === 1 ? 120 : lvl === 2 ? 260 : 480;
      } else if (t.structure === 'sewage_plant' && t.hasPower) {
        sewagePlants.push({ x, z, lvl });
      }
      if (t.hasPower && t.hasWater) {
        if (t.structure === 'hospital') hospitals.push({ x, z, lvl });
        else if (t.structure === 'school') schools.push({ x, z, lvl });
      }
    }
  }

  // 5. Aggregate Metrics & RCI Demand
  let population = 0;
  let commercialJobs = 0;
  let industrialJobs = 0;
  let dailyTaxIncome = 0;
  let dailyUpkeep = 0;
  let congestedRoads = 0;
  let ruinedBuildings = 0;
  let happinessSum = 0;
  let happinessCount = 0;

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (tile.elevatedRoad) {
        dailyUpkeep += getRoadUpkeepForElevation(tile.elevatedRoad.elevation);
        if (tile.elevatedRoad.congested) congestedRoads++;
      }
      if (tile.structure === 'road') {
        dailyUpkeep += getRoadUpkeepForElevation(0);
        if (tile.congested) congestedRoads++;
        continue;
      }

      if (tile.structure === 'none') continue;

      if (tile.structure === 'residential' || tile.structure === 'commercial' || tile.structure === 'industrial') {
        tile.occupants = getOccupantsForBuilding(tile.structure, tile.level, tile.ruined);

        if (tile.ruined) {
          ruinedBuildings++;
          tile.happiness = 10;
          happinessSum += 10;
          happinessCount++;
          continue;
        }

        let happy = 62;
        if (tile.hasPower) happy += 12;
        else happy -= 30;
        if (tile.hasWater) happy += 12;
        else happy -= 30;
        happy += Math.round((tile.landValue - 40) * 0.45);
        if (tile.structure === 'residential') {
          happy -= Math.round(tile.pollution * 0.65);
        }
        if (ordinances.freeTransit) happy += 6;
        if (ordinances.beautification) happy += 5;
        let bestHospBonus = 0;
        for (const h of hospitals) {
          if (Math.hypot(h.x - x, h.z - z) <= 6.5 + (h.lvl - 1) * 1.2) {
            bestHospBonus = Math.max(bestHospBonus, h.lvl === 3 ? 22 : h.lvl === 2 ? 15 : 10);
          }
        }
        happy += bestHospBonus;

        let bestSchoolBonus = 0;
        for (const s of schools) {
          if (Math.hypot(s.x - x, s.z - z) <= 5.5 + (s.lvl - 1)) {
            bestSchoolBonus = Math.max(bestSchoolBonus, s.lvl === 3 ? 13 : s.lvl === 2 ? 9 : 6);
          }
        }
        happy += bestSchoolBonus;

        if (tile.hasWater && sewagePlants.length > 0) {
          let bestSewageBonus = 4;
          for (const sw of sewagePlants) {
            if (Math.hypot(sw.x - x, sw.z - z) <= 7 + sw.lvl * 1.5) {
              bestSewageBonus = Math.max(bestSewageBonus, sw.lvl === 3 ? 11 : sw.lvl === 2 ? 8 : 5);
            }
          }
          happy += bestSewageBonus;
        }

        const zoneTax = taxRates[tile.structure];
        happy += Math.round((9 - zoneTax) * 2.2);

        let nearCongestion = false;
        for (const d of DIRS) {
          const nx = x + d.x;
          const nz = z + d.z;
          if (inBounds(nx, nz) && grid[nz][nx].congested) {
            nearCongestion = true;
            break;
          }
        }
        if (nearCongestion) happy -= 14;
        tile.happiness = Math.max(5, Math.min(100, happy));
        happinessSum += tile.happiness;
        happinessCount++;

        const efficiency = nearCongestion ? 0.78 : 1;
        const happyMult = 0.65 + (tile.happiness / 100) * 0.55;
        const taxMult = zoneTax / 9;

        if (tile.structure === 'residential') {
          population += tile.occupants;
          dailyTaxIncome += Math.round((tile.level === 1 ? 14 : tile.level === 2 ? 42 : 95) * happyMult * efficiency * taxMult);
        } else if (tile.structure === 'commercial') {
          commercialJobs += tile.occupants;
          dailyTaxIncome += Math.round((tile.level === 1 ? 18 : tile.level === 2 ? 52 : 118) * happyMult * efficiency * taxMult);
        } else if (tile.structure === 'industrial') {
          industrialJobs += tile.occupants;
          dailyTaxIncome += Math.round((tile.level === 1 ? 20 : tile.level === 2 ? 56 : 120) * efficiency * taxMult);
        }
      } else {
        const spec = TOOL_SPECS[tile.structure as ToolId];
        if (spec) {
          const lvl = Math.max(1, Math.min(3, tile.level || 1)) as 1 | 2 | 3;
          dailyUpkeep += Math.round(spec.upkeep * FACILITY_UPKEEP_MULT[lvl]);
        }
      }
    }
  }

  if (ordinances.freeTransit) dailyUpkeep += 25;
  if (ordinances.ecoConservation) dailyUpkeep += 20;
  if (ordinances.beautification) dailyUpkeep += 30;
  if ((state.loanBalance ?? 0) > 0) {
    dailyUpkeep += Math.round((state.loanBalance / LOAN_UNIT_AMOUNT) * LOAN_UNIT_INTEREST);
  }

  const jobs = commercialJobs + industrialJobs;
  const wasteProduced = Math.round(population * 0.45 + commercialJobs * 0.25 + industrialJobs * 0.4);
  const wastePenalty = population >= 160 && wasteProduced > wasteCapacity ? 4 : 0;
  const avgHappiness = happinessCount > 0 ? Math.max(5, Math.round(happinessSum / happinessCount) - wastePenalty) : 78;

  state.rci = calculateRCIDemand(population, commercialJobs, industrialJobs, avgHappiness, taxRates);
  state.metrics = {
    population,
    jobs,
    commercialJobs,
    industrialJobs,
    happiness: avgHappiness,
    powerProduced,
    powerConsumed,
    waterProduced,
    waterConsumed,
    wasteProduced,
    wasteCapacity,
    dailyTaxIncome,
    dailyUpkeep,
    dailyNetIncome: dailyTaxIncome - dailyUpkeep,
    congestedRoads,
    ruinedBuildings,
  };
}

export function calculateRCIDemand(
  population: number,
  commercialJobs: number,
  industrialJobs: number,
  happiness: number,
  taxRates: TaxRates = DEFAULT_TAX_RATES,
): RCIDemand {
  const totalJobs = commercialJobs + industrialJobs;
  const happyOffset = (happiness - 65) * 0.35;

  const jobRatioDiff = totalJobs * 1.15 - population;
  const rRaw =
    (population === 0 && totalJobs === 0 ? 65 : 22 + jobRatioDiff * 1.2 + happyOffset) +
    (9 - taxRates.residential) * 4;

  const targetCom = population * 0.42 + industrialJobs * 0.2;
  const cRaw =
    (population === 0 ? 35 : 18 + (targetCom - commercialJobs) * 1.8 + happyOffset * 0.5) +
    (9 - taxRates.commercial) * 4;

  const targetInd = commercialJobs * 0.8 + population * 0.28;
  const iRaw =
    (population === 0 && totalJobs === 0 ? 55 : 20 + (targetInd - industrialJobs) * 1.5) +
    (9 - taxRates.industrial) * 4;

  const clampDemand = (v: number) => Math.max(-100, Math.min(100, Math.round(v)));
  return {
    residential: clampDemand(rRaw),
    commercial: clampDemand(cRaw),
    industrial: clampDemand(iRaw),
  };
}

interface RoadGraphNode {
  x: number;
  z: number;
  elevation: RoadElevation;
}

const ROAD_GRAPH_TOTAL = GRID_SIZE * GRID_SIZE * 3;
const bfsVisitedStamp = new Int32Array(ROAD_GRAPH_TOTAL);
const bfsGoalStamp = new Int32Array(GRID_SIZE * GRID_SIZE);
const bfsParentIdx = new Int32Array(ROAD_GRAPH_TOTAL);
const bfsQueueIdx = new Int32Array(ROAD_GRAPH_TOTAL);
let bfsStampCounter = 1;

function findShortestRoadPath(
  grid: TileState[][],
  start: GridCoord,
  goalMark: number,
): RoadGraphNode[] | null {
  bfsStampCounter++;
  if (bfsStampCounter > 1_000_000_000) {
    bfsVisitedStamp.fill(0);
    bfsStampCounter = 1;
  }
  const stamp = bfsStampCounter;
  const layerStride = GRID_SIZE * GRID_SIZE;
  const startNode = start.z * GRID_SIZE + start.x; // elevation = 0

  bfsVisitedStamp[startNode] = stamp;
  bfsParentIdx[startNode] = -1;
  let head = 0;
  let tail = 0;
  bfsQueueIdx[tail++] = startNode;

  let foundNode = -1;

  while (head < tail) {
    const cur = bfsQueueIdx[head++];
    const curElev = Math.floor(cur / layerStride) as RoadElevation;
    const rem = cur - curElev * layerStride;
    const cz = Math.floor(rem / GRID_SIZE);
    const cx = rem - cz * GRID_SIZE;

    if (curElev === 0 && bfsGoalStamp[rem] === goalMark && cur !== startNode) {
      foundNode = cur;
      break;
    }

    const curTile = grid[cz][cx];
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d].x;
      const nz = cz + DIRS[d].z;
      if (!inBounds(nx, nz)) continue;
      const nt = grid[nz][nx];
      const cellIdx = nz * GRID_SIZE + nx;

      if (nt.structure === 'road' && curElev <= 1) {
        const allowRampToGround = curElev === 0 || nt.elevatedRoad === null;
        if (allowRampToGround && bfsVisitedStamp[cellIdx] !== stamp) {
          bfsVisitedStamp[cellIdx] = stamp;
          bfsParentIdx[cellIdx] = cur;
          bfsQueueIdx[tail++] = cellIdx;
        }
      }
      if (nt.elevatedRoad && Math.abs(curElev - nt.elevatedRoad.elevation) <= 1) {
        const allowGroundToRamp = curElev > 0 || curTile.elevatedRoad === null;
        if (allowGroundToRamp) {
          const ne = nt.elevatedRoad.elevation;
          const nNode = ne * layerStride + cellIdx;
          if (bfsVisitedStamp[nNode] !== stamp) {
            bfsVisitedStamp[nNode] = stamp;
            bfsParentIdx[nNode] = cur;
            bfsQueueIdx[tail++] = nNode;
          }
        }
      }
    }
  }

  if (foundNode === -1) return null;
  const path: RoadGraphNode[] = [];
  let cursor = foundNode;
  while (cursor !== -1) {
    const e = Math.floor(cursor / layerStride) as RoadElevation;
    const rem = cursor - e * layerStride;
    const z = Math.floor(rem / GRID_SIZE);
    const x = rem - z * GRID_SIZE;
    path.push({ x, z, elevation: e });
    cursor = bfsParentIdx[cursor];
  }
  path.reverse();
  return path;
}

let bfsGoalCounter = 1;

export function updateTrafficAndRoutes(state: CityState): void {
  const { grid } = state;
  const originMap = new Map<number, { road: GridCoord; weight: number }>();
  const workRoadNodes: GridCoord[] = [];
  const busDepots: Array<{ x: number; z: number; level: 1 | 2 | 3 }> = [];

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      if (t.structure === 'bus_depot' && !t.ruined) {
        const lvl = Math.max(1, Math.min(3, t.level || 1)) as 1 | 2 | 3;
        busDepots.push({ x, z, level: lvl });
      }
      if (t.elevatedRoad) {
        t.elevatedRoad.trafficLoad = 0;
        t.elevatedRoad.congested = false;
      }
      if (t.structure === 'road') {
        t.trafficLoad = 0;
        t.congested = false;
        continue;
      }
      if (t.ruined || t.level === 0) continue;

      let adjRoad: GridCoord | null = null;
      for (const d of DIRS) {
        const nx = x + d.x;
        const nz = z + d.z;
        if (inBounds(nx, nz) && grid[nz][nx].structure === 'road') {
          adjRoad = { x: nx, z: nz };
          break;
        }
      }
      if (!adjRoad) continue;

      if (t.structure === 'residential') {
        const key = adjRoad.z * GRID_SIZE + adjRoad.x;
        const existing = originMap.get(key);
        if (existing) {
          existing.weight += t.level;
        } else {
          originMap.set(key, { road: adjRoad, weight: t.level });
        }
      } else if (t.structure === 'commercial' || t.structure === 'industrial') {
        workRoadNodes.push(adjRoad);
      }
    }
  }

  const resRoadNodes = Array.from(originMap.values());
  const routes: CarRoute[] = [];
  let nextRouteId = 1;
  const maxBusLevel = busDepots.reduce((m, d) => Math.max(m, d.level), 0);

  if (workRoadNodes.length > 0 && resRoadNodes.length > 0) {
    bfsGoalCounter++;
    if (bfsGoalCounter > 1_000_000_000) {
      bfsGoalStamp.fill(0);
      bfsGoalCounter = 1;
    }
    const goalMark = bfsGoalCounter;
    for (const g of workRoadNodes) {
      bfsGoalStamp[g.z * GRID_SIZE + g.x] = goalMark;
    }

    const MAX_ORIGINS = 48;
    const sampleStep = resRoadNodes.length > MAX_ORIGINS ? resRoadNodes.length / MAX_ORIGINS : 1;
    const count = Math.min(MAX_ORIGINS, resRoadNodes.length);

    for (let s = 0; s < count; s++) {
      const originIdx = Math.min(resRoadNodes.length - 1, Math.floor(s * sampleStep));
      const origin = resRoadNodes[originIdx];
      const path = findShortestRoadPath(grid, origin.road, goalMark);
      if (path && path.length >= 2) {
        const loadBoost = Math.round((16 + origin.weight * 14) * sampleStep);
        for (const step of path) {
          const stTile = grid[step.z][step.x];
          if (step.elevation === 0) {
            stTile.trafficLoad = Math.min(100, stTile.trafficLoad + loadBoost);
          } else if (stTile.elevatedRoad) {
            stTile.elevatedRoad.trafficLoad = Math.min(100, stTile.elevatedRoad.trafficLoad + loadBoost);
          }
        }
        if (routes.length < 36) {
          const busMod = maxBusLevel >= 3 ? 2 : maxBusLevel === 2 ? 3 : 4;
          const isBus = (busDepots.length > 0 || state.ordinances?.freeTransit) && s % busMod === (busMod === 2 ? 0 : 1);
          routes.push({
            id: nextRouteId++,
            path,
            colorIndex: isBus ? 6 : s % 6,
            speed: isBus ? 2.9 : 3.2 + (s % 3) * 0.55,
          });
        }
      }
    }
  }

  const transitMult = state.ordinances?.freeTransit ? 0.85 : 1;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      let busFactor = 1;
      for (const d of busDepots) {
        if (Math.hypot(d.x - x, d.z - z) <= 7.5 + (d.level - 1) * 1.5) {
          busFactor = Math.min(busFactor, d.level === 3 ? 0.4 : d.level === 2 ? 0.52 : 0.65);
        }
      }
      const roadMult = busFactor * transitMult;
      if (t.structure === 'road') {
        t.trafficLoad = Math.round(t.trafficLoad * roadMult);
        t.congested = t.trafficLoad >= 70;
      }
      if (t.elevatedRoad) {
        t.elevatedRoad.trafficLoad = Math.round(t.elevatedRoad.trafficLoad * roadMult);
        t.elevatedRoad.congested = t.elevatedRoad.trafficLoad >= 70;
      }
    }
  }

  state.activeCarRoutes = routes;
}

export function stepSimulationDay(
  state: CityState,
): { topologyChanged: boolean; milestoneReached?: { title: string; reward: number } } {
  let topologyChanged = false;
  state.day += 1;
  state.hour = (state.hour + 6) % 24;

  const { grid, rci } = state;

  const schoolPositions: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      if (t.structure === 'school' && !t.ruined && t.hasPower && t.hasWater) {
        const lvl = Math.max(1, Math.min(3, t.level || 1)) as 1 | 2 | 3;
        schoolPositions.push({ x, z, lvl });
      }
    }
  }

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];

      if (tile.zone && tile.structure === 'none' && tile.hasRoadAccess) {
        const demand = rci[tile.zone];
        if (demand > 0) {
          tile.upgradeProgress += Math.min(55, 22 + demand * 0.45);
          if (tile.upgradeProgress >= 100) {
            tile.structure = tile.zone;
            tile.level = 1;
            tile.upgradeProgress = 0;
            tile.unservicedDays = 0;
            tile.ruined = false;
            topologyChanged = true;
          }
        }
        continue;
      }

      if (tile.structure !== 'residential' && tile.structure !== 'commercial' && tile.structure !== 'industrial') {
        continue;
      }

      if (!tile.hasPower || !tile.hasWater) {
        tile.unservicedDays += 1;
        tile.upgradeProgress = Math.max(0, tile.upgradeProgress - 20);
        if (tile.unservicedDays >= 6 && !tile.ruined) {
          tile.ruined = true;
          topologyChanged = true;
        }
        continue;
      }

      if (tile.ruined) {
        tile.unservicedDays = 0;
        tile.ruined = false;
        topologyChanged = true;
      } else {
        tile.unservicedDays = 0;
      }

      if (tile.level < 3) {
        const requiredLandValue = tile.level === 1 ? 38 : 56;
        const requiredHappiness = tile.level === 1 ? 58 : 70;
        if (tile.landValue >= requiredLandValue && tile.happiness >= requiredHappiness) {
          let schoolBoost = 1;
          for (const s of schoolPositions) {
            if (Math.hypot(s.x - x, s.z - z) <= 5.5 + (s.lvl - 1)) {
              schoolBoost = Math.max(schoolBoost, s.lvl === 3 ? 1.6 : s.lvl === 2 ? 1.4 : 1.25);
            }
          }
          const growthRate =
            (18 + (tile.landValue - requiredLandValue) * 0.6 + (tile.happiness - requiredHappiness) * 0.5) *
            schoolBoost;
          tile.upgradeProgress += Math.max(12, Math.min(55, growthRate));
          if (tile.upgradeProgress >= 100) {
            tile.level = (tile.level + 1) as 2 | 3;
            tile.upgradeProgress = 0;
            topologyChanged = true;
          }
        }
      }
    }
  }

  if (topologyChanged || state.day % 3 === 0) {
    updateTrafficAndRoutes(state);
  }
  recomputeCityNetworksAndMetrics(state);

  state.funds += state.metrics.dailyNetIncome;

  if (!state.achievedMilestones) state.achievedMilestones = [];
  let milestoneReached: { title: string; reward: number } | undefined;
  for (const ms of CITY_MILESTONES) {
    if (state.metrics.population >= ms.threshold && !state.achievedMilestones.includes(ms.threshold)) {
      state.achievedMilestones.push(ms.threshold);
      state.funds += ms.reward;
      milestoneReached = { title: ms.title, reward: ms.reward };
    }
  }

  if (topologyChanged) {
    state.revision += 1;
  }

  return { topologyChanged, milestoneReached };
}

export function upgradeFacilityAt(
  state: CityState,
  x: number,
  z: number,
): { upgraded: boolean; cost: number; newLevel?: 2 | 3; reason?: string } {
  if (!inBounds(x, z)) return { upgraded: false, cost: 0, reason: '範囲外です' };
  const tile = state.grid[z][x];
  if (!isUpgradeableFacility(tile.structure)) {
    return { upgraded: false, cost: 0, reason: 'この施設は手動アップグレード対象外です' };
  }
  if (tile.level >= 3) {
    return { upgraded: false, cost: 0, reason: 'すでに最大レベル (Lv.3) です' };
  }
  const info = getFacilityUpgradeInfo(tile.structure, tile.level);
  if (!info) return { upgraded: false, cost: 0 };
  if (state.funds < info.cost) {
    return {
      upgraded: false,
      cost: info.cost,
      reason: `アップグレード資金が不足しています（必要: $${info.cost.toLocaleString()}）`,
    };
  }

  const nextLevel = Math.min(3, Math.max(2, (tile.level || 1) + 1)) as 2 | 3;
  tile.level = nextLevel;
  state.funds -= info.cost;
  state.revision += 1;
  recomputeCityNetworksAndMetrics(state);
  if (tile.structure === 'bus_depot') {
    updateTrafficAndRoutes(state);
  }
  return { upgraded: true, cost: info.cost, newLevel: nextLevel };
}

export function setCityTaxRate(state: CityState, sector: ZoneType, rate: number): void {
  if (!state.taxRates) state.taxRates = { ...DEFAULT_TAX_RATES };
  state.taxRates[sector] = Math.max(5, Math.min(18, Math.round(rate)));
  recomputeCityNetworksAndMetrics(state);
}

export function toggleCityOrdinance(state: CityState, key: keyof CityOrdinances): void {
  if (!state.ordinances) state.ordinances = { ...DEFAULT_ORDINANCES };
  state.ordinances[key] = !state.ordinances[key];
  if (key === 'freeTransit') {
    updateTrafficAndRoutes(state);
  }
  recomputeCityNetworksAndMetrics(state);
}

export function takeCityLoan(state: CityState): { ok: boolean; reason?: string } {
  if ((state.loanBalance ?? 0) >= LOAN_UNIT_AMOUNT * 3) {
    return { ok: false, reason: '市債の借入上限 ($30,000) に達しています' };
  }
  state.loanBalance = (state.loanBalance ?? 0) + LOAN_UNIT_AMOUNT;
  state.funds += LOAN_UNIT_AMOUNT;
  recomputeCityNetworksAndMetrics(state);
  return { ok: true };
}

export function repayCityLoan(state: CityState): { ok: boolean; reason?: string } {
  if ((state.loanBalance ?? 0) < LOAN_UNIT_AMOUNT) {
    return { ok: false, reason: '返済できる借入残高がありません' };
  }
  if (state.funds < LOAN_UNIT_AMOUNT) {
    return { ok: false, reason: '返済に必要な資金 ($10,000) が不足しています' };
  }
  state.loanBalance -= LOAN_UNIT_AMOUNT;
  state.funds -= LOAN_UNIT_AMOUNT;
  recomputeCityNetworksAndMetrics(state);
  return { ok: true };
}

export function getTileInspectorInfo(state: CityState, x: number, z: number): TileInspectorInfo | null {
  if (!inBounds(x, z)) return null;
  const tile = state.grid[z][x];
  if (tile.structure === 'none' && !tile.zone && !tile.elevatedRoad && !tile.hasWaterPipe && !tile.hasPowerCable) {
    return null;
  }

  const nameMap: Record<StructureType, string> = {
    none: tile.zone === 'residential' ? '住宅予定地' : tile.zone === 'commercial' ? '商業予定地' : tile.zone === 'industrial' ? '工業予定地' : '地下インフラ配線',
    road: '一般道路',
    residential: tile.level === 1 ? '一軒家' : tile.level === 2 ? '中規模アパート' : '高層マンション',
    commercial: tile.level === 1 ? '路面店舗' : tile.level === 2 ? '商業オフィスビル' : 'ショッピングタワー',
    industrial: tile.level === 1 ? '町工場' : tile.level === 2 ? '物流倉庫群' : '大型製造工場',
    wind_turbine: tile.level === 3 ? '超大型風力タワー' : tile.level === 2 ? '大型風力タービン' : '風力タービン',
    solar_plant: tile.level === 3 ? '次世代ソーラー発電拠点' : tile.level === 2 ? '高出力太陽光発電所' : '太陽光発電所',
    coal_plant: tile.level === 3 ? '脱硫型大型石炭発電所' : tile.level === 2 ? '増強石炭発電所' : '石炭発電所',
    water_tower: tile.level === 3 ? '大型ドーム貯水塔' : tile.level === 2 ? '高圧給水塔' : '給水塔',
    sewage_plant: tile.level === 3 ? '高度UV下水処理場' : tile.level === 2 ? '拡充下水処理場' : '下水処理場',
    garbage_dump: tile.level === 3 ? '先端サーマルごみ処理場' : tile.level === 2 ? '高効率ごみ処理場' : 'ごみ処理場',
    recycling_center: tile.level === 3 ? '総合資源循環センター' : tile.level === 2 ? '広域リサイクル工場' : 'リサイクル工場',
    park_small: tile.level === 3 ? '記念都市公園' : tile.level === 2 ? '整備された公園' : '小さな公園',
    fountain_plaza: tile.level === 3 ? 'グランド噴水広場' : tile.level === 2 ? '光の噴水広場' : '噴水広場',
    school: tile.level === 3 ? '市立総合学園' : tile.level === 2 ? '市立中学校・高校' : '市立学校',
    hospital: tile.level === 3 ? '救命救急医療センター' : tile.level === 2 ? '地域中核病院' : '総合病院',
    police_station: tile.level === 3 ? '中央警察本部' : tile.level === 2 ? '管区警察署' : '警察署',
    fire_station: tile.level === 3 ? '高度防災消防本部' : tile.level === 2 ? '拡充消防署' : '消防署',
    bus_depot: tile.level === 3 ? '市営バスターミナル' : tile.level === 2 ? '中央バス営業所' : 'バス営業所',
  };

  const categoryMap: Record<StructureType, string> = {
    none: tile.zone ? '未開発区画' : '地下インフラ',
    road: '交通インフラ',
    residential: '住宅区画',
    commercial: '商業区画',
    industrial: '工業区画',
    wind_turbine: '電力施設',
    solar_plant: '電力施設',
    coal_plant: '電力施設',
    water_tower: '水道施設',
    sewage_plant: '下水・水質施設',
    garbage_dump: '衛生・ごみ処理施設',
    recycling_center: '環境・衛生施設',
    park_small: '公園・レジャー',
    fountain_plaza: '公園・レジャー',
    school: '教育・公共サービス',
    hospital: '医療・公共サービス',
    police_station: '公共サービス',
    fire_station: '公共サービス',
    bus_depot: '公共交通インフラ',
  };

  let taxContribution = 0;
  let upkeepCost = 0;
  if (tile.structure === 'residential' && !tile.ruined) {
    taxContribution = tile.level === 1 ? 14 : tile.level === 2 ? 42 : 95;
  } else if (tile.structure === 'commercial' && !tile.ruined) {
    taxContribution = tile.level === 1 ? 18 : tile.level === 2 ? 52 : 118;
  } else if (tile.structure === 'industrial' && !tile.ruined) {
    taxContribution = tile.level === 1 ? 20 : tile.level === 2 ? 56 : 120;
  } else if (tile.structure !== 'none') {
    const spec = TOOL_SPECS[tile.structure as ToolId];
    const lvl = Math.max(1, Math.min(3, tile.level || 1)) as 1 | 2 | 3;
    upkeepCost = spec ? Math.round(spec.upkeep * FACILITY_UPKEEP_MULT[lvl]) : 0;
  }
  if (tile.elevatedRoad) {
    upkeepCost += getRoadUpkeepForElevation(tile.elevatedRoad.elevation);
  }

  const requiresPower = getBuildingPowerUse(tile) > 0;
  const requiresWater = getBuildingWaterUse(tile) > 0;

  let environmentVerdict = '良好な都市環境';
  if (tile.ruined) {
    environmentVerdict = 'インフラ停止により廃墟化（電力・水道を回復してください）';
  } else if (requiresPower && !tile.hasPower && requiresWater && !tile.hasWater) {
    environmentVerdict = '電力と水道が不足しています（道路下の水道管・電線を確認してください）';
  } else if (requiresPower && !tile.hasPower) {
    environmentVerdict = '電力供給が不足しています';
  } else if (requiresWater && !tile.hasWater) {
    environmentVerdict = '水道供給が不足しています';
  } else if (tile.structure === 'road' && (!tile.hasWaterPipe || !tile.hasPowerCable)) {
    environmentVerdict = '道路に水道管・送電線が未埋設です（「電気・水道」タブで埋設できます）';
  } else if (tile.pollution >= 35) {
    environmentVerdict = '工場・発電所の騒音と汚染が周辺に影響しています';
  } else if (tile.congested || tile.elevatedRoad?.congested) {
    environmentVerdict = '交通渋滞が発生しています';
  } else if (tile.elevatedRoad && tile.structure === 'road') {
    environmentVerdict = '地上道路と高架橋が立体交差で分離されています';
  } else if (tile.elevatedRoad && isWaterTile(tile)) {
    environmentVerdict = '河川を跨ぐ高架橋梁として機能しています';
  } else if (tile.landValue >= 65) {
    environmentVerdict = '公園・水辺に恵まれた人気エリアです';
  }

  const occupantLabel =
    tile.structure === 'residential'
      ? '居住者数'
      : tile.structure === 'commercial' || tile.structure === 'industrial'
        ? '労働者数'
        : '施設規模';

  let title = tile.ruined ? `${nameMap[tile.structure]}（廃墟）` : nameMap[tile.structure];
  let categoryLabel = categoryMap[tile.structure];
  if (tile.elevatedRoad) {
    categoryLabel = '立体交通インフラ';
    const elevName = tile.elevatedRoad.elevation === 2 ? '高架橋 (+10m)' : '立体スロープ (+5m)';
    title = tile.structure === 'road' ? `立体交差（${elevName} + 地上道路）` : elevName;
  }

  const trafficLoad = tile.elevatedRoad
    ? Math.max(tile.trafficLoad, tile.elevatedRoad.trafficLoad)
    : tile.trafficLoad;
  const congested = tile.congested || Boolean(tile.elevatedRoad?.congested);

  const upgradeInfo = getFacilityUpgradeInfo(tile.structure, tile.level);
  let performanceText: string | null = null;
  if (tile.structure !== 'none' && tile.structure !== 'road') {
    const spec = TOOL_SPECS[tile.structure as ToolId];
    const lvl = Math.max(1, Math.min(3, tile.level || 1)) as 1 | 2 | 3;
    if (tile.structure === 'garbage_dump') {
      const cap = lvl === 1 ? 160 : lvl === 2 ? 350 : 640;
      const pow = Math.round(spec.powerOutput * FACILITY_OUTPUT_MULT[lvl]);
      performanceText = `ごみ処理 ${cap}t · 余熱発電 +${pow} MW`;
    } else if (tile.structure === 'sewage_plant') {
      const wat = Math.round(spec.waterOutput * FACILITY_OUTPUT_MULT[lvl]);
      performanceText = `再生水供給 +${wat} kL · 水質浄化`;
    } else if (tile.structure === 'recycling_center') {
      const cap = lvl === 1 ? 120 : lvl === 2 ? 260 : 480;
      performanceText = `資源処理 ${cap}t · 周辺環境浄化`;
    } else if (tile.structure === 'bus_depot') {
      const red = lvl === 3 ? 60 : lvl === 2 ? 48 : 35;
      performanceText = `周辺渋滞を ${red}% 緩和`;
    } else if (spec && spec.powerOutput > 0) {
      const pow = Math.round(spec.powerOutput * FACILITY_OUTPUT_MULT[lvl]);
      performanceText = `発電出力 +${pow} MW`;
    } else if (spec && spec.waterOutput > 0) {
      const wat = Math.round(spec.waterOutput * FACILITY_OUTPUT_MULT[lvl]);
      performanceText = `給水能力 +${wat} kL`;
    }
  }

  const maxLevel =
    tile.structure === 'residential' ||
    tile.structure === 'commercial' ||
    tile.structure === 'industrial' ||
    isUpgradeableFacility(tile.structure)
      ? 3
      : 1;

  return {
    x,
    z,
    structure: tile.structure,
    title,
    subtitle: `座標 (${x + 1}, ${z + 1}) · 標高 ${tile.terrainHeight.toFixed(1)}m`,
    categoryLabel,
    level: tile.level,
    maxLevel,
    occupants: tile.occupants,
    occupantLabel,
    hasPower: tile.hasPower,
    hasWater: tile.hasWater,
    hasWaterPipe: tile.hasWaterPipe,
    hasPowerCable: tile.hasPowerCable,
    requiresPower,
    requiresWater,
    connectedToPowerGrid: tile.connectedToPowerGrid || Boolean(tile.elevatedRoad?.connectedToPowerGrid),
    connectedToWaterGrid: tile.connectedToWaterGrid || Boolean(tile.elevatedRoad?.connectedToWaterGrid),
    hasRoadAccess: tile.hasRoadAccess,
    ruined: tile.ruined,
    happiness: tile.happiness,
    landValue: tile.landValue,
    pollution: tile.pollution,
    trafficLoad,
    congested,
    upgradeProgress: Math.round(tile.upgradeProgress),
    upgradeCost: upgradeInfo ? upgradeInfo.cost : null,
    upgradeBenefit: upgradeInfo ? upgradeInfo.benefit : null,
    performanceText,
    taxContribution,
    upkeepCost,
    environmentVerdict,
  };
}

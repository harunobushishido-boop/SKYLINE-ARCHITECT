import {
  CANAL_UPKEEP,
  ELECTION_INTERVAL_DAYS,
  LIGHTHOUSE_NIGHT_HAPPINESS_BOOST,
  LIGHTHOUSE_RADIUS,
  START_FUNDS,
  SUBWAY_UPKEEP,
  WATERBUS_UPKEEP,
  WEATHER_INTERVAL_DAYS,
} from './constants';
import {
  applyDefault12FieldsToCity,
  canBuildCampaignStage,
  canDigCanalAt,
  canMergeBuildings,
  cleanupInvalidMerges,
  computeCanalMask,
  computeDailySystemsAndTourism,
  computeSubwayMask,
  computeSubwayRoutes,
  computeWaterbusRoutes,
  createSeededRng,
  getHeliHappinessBoost,
  getOrdinanceEffectMultiplier,
  getSisterCityPopGrowthMult,
  getWaterbusLoopHappinessBoost,
  getWeddingTileHappinessBoost,
  hasCruisePierBuilt,
  isNavigableWater,
  isOceanAdjacentLand,
  isWaterAdjacentLand,
  stepDailyPhase12,
} from './systems12';
import {
  CarRoute,
  ChallengeResult,
  CityEventInfo,
  CityMetrics,
  CityOrdinances,
  CityState,
  GRID_SIZE,
  GameMode,
  INITIAL_FUNDS,
  OrdinanceKey,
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
  TrainRoute,
  ZoneType,
} from './types';

export {
  MERGEABLE_STRUCTURES,
  ORDINANCE_CATALOG,
  ALL_ORDINANCE_KEYS,
  addAlbumEntry,
  advanceWaterbusQueues,
  bookNightHeliFlight,
  canBuildCampaignStage,
  canDigCanalAt,
  canMergeBuildings,
  computeApprovalRating,
  computeWaterbusRoutes,
  distributeTourismBrochure,
  formSisterCityAgreement,
  getOrdinanceEffectMultiplier,
  getWeatherLabel,
  hasCruisePierBuilt,
  holdOrdinanceHearing,
  isOceanAdjacentLand,
  isWaterAdjacentLand,
  repealAndReplaceOrdinance,
} from './systems12';

export const DEFAULT_TAX_RATES: TaxRates = {
  residential: 9,
  commercial: 9,
  industrial: 9,
};

export const DEFAULT_ORDINANCES: CityOrdinances = {
  freeTransit: false,
  ecoConservation: false,
  beautification: false,
  waterSaving: false,
  nightTourism: false,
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
  'geothermal_plant',
  'coal_plant',
  'water_tower',
  'sewage_plant',
  'garbage_dump',
  'recycling_center',
  'park_small',
  'fountain_plaza',
  'botanical_garden',
  'stadium',
  'ferris_wheel',
  'merry_go_round',
  'clock_tower',
  'sky_tower',
  'opera_house',
  'dome_pavilion',
  'school',
  'university',
  'library',
  'hospital',
  'police_station',
  'fire_station',
  'city_hall',
  'bus_depot',
  'train_station',
  'parking_lot',
  'parking_plaza',
  'lighthouse',
  'waterbus_stop',
  'subway_station',
  'interchange_station',
  'airport',
  'heliport',
  'cruise_pier',
  'fishing_harbor',
  'food_stall_street',
  'gallery_street',
  'sightseeing_bus_stop',
]);

export const SPECIAL_LANDMARK_TOOLS: ToolId[] = [
  'merry_go_round',
  'sky_tower',
  'opera_house',
  'dome_pavilion',
];

const SPECIAL_LANDMARK_SET = new Set<ToolId>(SPECIAL_LANDMARK_TOOLS);

export interface PeriodicEventTemplate {
  id: string;
  title: string;
  subtitle: string;
  bonusFunds: number;
  unlockedTool: ToolId;
  unlockedLabel: string;
}

export const PERIODIC_EVENT_SCHEDULE: PeriodicEventTemplate[] = [
  {
    id: 'grand_carnival',
    title: '桜と光の観光パレード',
    subtitle: '市民が賑わう移動遊園地フェス開催！特別建物が建設可能になりました',
    bonusFunds: 2000,
    unlockedTool: 'merry_go_round',
    unlockedLabel: '回転木馬パーク',
  },
  {
    id: 'skyline_expo',
    title: 'スカイライン都市博覧会',
    subtitle: '未来都市博覧会の成功を記念し、展望ランドマークが解禁されました',
    bonusFunds: 2600,
    unlockedTool: 'sky_tower',
    unlockedLabel: 'スカイ展望タワー',
  },
  {
    id: 'music_arts_fest',
    title: '国際音楽・芸術フェスティバル',
    subtitle: '文化都市として表彰され、オペラハウスの建設助成が決定しました',
    bonusFunds: 2800,
    unlockedTool: 'opera_house',
    unlockedLabel: '市民オペラハウス',
  },
  {
    id: 'starlight_gala',
    title: '星空イルミネーション祭',
    subtitle: '煌めく光の記念祭典により、ガラスの記念パビリオンが開放されました',
    bonusFunds: 3200,
    unlockedTool: 'dome_pavilion',
    unlockedLabel: 'クリスタルパビリオン',
  },
];

export function isSpecialLandmarkToolUnlocked(state: CityState, tool: ToolId): boolean {
  if (!SPECIAL_LANDMARK_SET.has(tool)) return true;
  return Array.isArray(state.unlockedSpecialTools) && state.unlockedSpecialTools.includes(tool);
}

export function getNextPeriodicEventDay(currentDay: number): number {
  if (currentDay < 4) return 4;
  const cycles = Math.floor((currentDay - 4) / 6) + 1;
  return 4 + cycles * 6;
}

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
  if (structure === 'geothermal_plant') {
    const curPow = Math.round(spec.powerOutput * FACILITY_OUTPUT_MULT[curLvl]);
    const nxtPow = Math.round(spec.powerOutput * FACILITY_OUTPUT_MULT[nextLevel]);
    const nxtWat = Math.round(spec.waterOutput * FACILITY_OUTPUT_MULT[nextLevel]);
    benefit = `発電 ${curPow}→${nxtPow} MW · 温泉給水 ${nxtWat} kL`;
  } else if (spec.powerOutput > 0) {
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
  } else if (structure === 'train_station') {
    benefit = nextLevel === 2 ? '渋滞緩和 45%→58% · 急行増発' : '渋滞緩和 58%→68% · ターミナル化';
  } else if (structure === 'parking_lot') {
    benefit = nextLevel === 2 ? '周辺渋滞緩和 18%→26% · EV充電対応' : '周辺渋滞緩和 26%→35% · 屋根付ソーラー';
  } else if (structure === 'parking_plaza') {
    benefit = nextLevel === 2 ? '周辺渋滞緩和 25%→36%' : '周辺渋滞緩和 36%→45%';
  } else if (structure === 'school') {
    benefit = nextLevel === 2 ? '成長速度 +40% · 効果範囲拡大' : '成長速度 +60% · 幸福度+13';
  } else if (structure === 'university') {
    benefit = nextLevel === 2 ? '成長 2.1倍 · 不満-14 · 税収+20%' : '成長 2.35倍 · 不満-18 · 広域研究';
  } else if (structure === 'library') {
    benefit = nextLevel === 2 ? '不満軽減 -11 · 成長 +25%' : '不満軽減 -14 · 文化地価強化';
  } else if (structure === 'city_hall') {
    benefit = nextLevel === 2 ? '広域不満 -10 · 行政範囲拡大' : '広域不満 -14 · 都市魅力最大化';
  } else if (structure === 'hospital') {
    benefit = nextLevel === 2 ? '医療幸福度 +15 · 効果範囲拡大' : '高度医療 +22 · 広域カバー';
  } else if (structure === 'stadium') {
    benefit = nextLevel === 2 ? '興行収入 +$65/日 · 魅力拡大' : '興行収入 +$95/日 · 巨大アリーナ';
  } else if (structure === 'ferris_wheel') {
    benefit = nextLevel === 2 ? '観光収入 +$38/日 · 幸福+15' : '観光収入 +$56/日 · 幸福+20';
  } else if (structure === 'merry_go_round') {
    benefit = nextLevel === 2 ? '観光収入 +$42/日 · 幸福+15' : '観光収入 +$62/日 · 幸福+20';
  } else if (structure === 'sky_tower') {
    benefit = nextLevel === 2 ? '展望収入 +$80/日 · 地価大幅UP' : '展望収入 +$115/日 · 都市象徴化';
  } else if (structure === 'opera_house') {
    benefit = nextLevel === 2 ? '公演収入 +$68/日 · 幸福+16' : '公演収入 +$96/日 · 幸福+22';
  } else if (structure === 'dome_pavilion') {
    benefit = nextLevel === 2 ? '展示収入 +$60/日 · 環境浄化強化' : '展示収入 +$85/日 · 広域魅力UP';
  } else if (structure === 'lighthouse') {
    benefit = nextLevel === 2 ? '夜間航路灯 +光束拡大 · 観光収入UP' : '大灯台化 · 夜間幸福+6＆観光地価強化';
  } else if (structure === 'waterbus_stop') {
    benefit = nextLevel === 2 ? '待機効率UP · 水上観光魅力強化' : '大型水上ターミナル化 · 周囲地価大幅UP';
  } else if (structure === 'subway_station' || structure === 'interchange_station') {
    benefit = nextLevel === 2 ? '地下輸送力強化 · 周辺渋滞大幅緩和' : '大深度ターミナル化 · 周辺地価UP';
  } else if (structure === 'airport') {
    benefit = nextLevel === 2 ? '中距離国際線就航 · 航空収入UP' : '国際ハブ空港化 · 航空運賃大幅UP';
  } else if (structure === 'heliport') {
    benefit = nextLevel === 2 ? '遊覧ヘリ増便 · ヘリ運賃UP' : 'VIPヘリターミナル化 · 夜間遊覧対応';
  } else if (structure === 'cruise_pier') {
    benefit = nextLevel === 2 ? '大型客船寄港 · 観光収入2倍' : '世界一周クルーズ拠点化 · 観光収入3倍';
  } else if (structure === 'fishing_harbor') {
    benefit = nextLevel === 2 ? '漁獲量拡大 · 夜間水揚げUP' : '遠洋漁業基地化 · 水揚げ収入大幅UP';
  } else if (structure === 'food_stall_street' || structure === 'gallery_street' || structure === 'sightseeing_bus_stop') {
    benefit = nextLevel === 2 ? '集客力強化 · 観光収入UP' : '名所ブランド化 · 観光＆地価最大化';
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

export function generateInitialTerrainHeight(x: number, z: number, seed = 0): number {
  const inStarter = x >= 12 && x <= 23 && z >= 12 && z <= 23;
  const phase = (seed % 100) * 0.06;
  const riverShift = seed !== 0 ? Math.sin(seed * 0.13) * 0.65 : 0;

  // Scenic winding river valley along the West outer sectors (x around 6..9)
  const riverCenterX = 7.4 + riverShift + Math.sin(z * 0.22 + phase) * 1.45;
  const riverDist = Math.abs(x - riverCenterX);
  let riverCarve = 0;
  if (riverDist < 2.6) {
    const t = 1 - riverDist / 2.6;
    riverCarve = -1.75 * t * t;
  }

  let hillRise = 0;
  if (!inStarter) {
    const eastSlope = Math.max(0, (x - 24.5) / 10);
    const northSlope = Math.max(0, (10.5 - z) / 10);
    const southSlope = Math.max(0, (z - 25.5) / 10);
    const undulation = 0.65 + 0.35 * Math.sin(x * 0.35 + z * 0.25 + phase * 0.5);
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

function createEmptyTile(x: number, z: number, terrainSeed = 0): TileState {
  const terrainHeight = generateInitialTerrainHeight(x, z, terrainSeed);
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
    hasRail: false,
    railMask: 0,
    elevatedRoad: null,
    hasWaterPipe: false,
    hasPowerCable: false,
    hasCanal: false,
    canalMask: 0,
    hasSubwayTunnel: false,
    subwayMask: 0,
    isBridgeLightUp: false,
    hasRoadAccess: false,
    connectedToPowerGrid: false,
    connectedToWaterGrid: false,
    hasPower: false,
    hasWater: false,
    hasWasteService: true,
    ruined: false,
    unservicedDays: 0,
    upgradeProgress: 0,
    landValue: 40,
    pollution: 0,
    trafficLoad: 0,
    congested: false,
    happiness: 78,
    occupants: 0,
    merged: null,
  };
}

export interface CreateCityOptions {
  gameMode?: GameMode;
  runSeed?: number;
  seed?: number;
  bestPopulation?: number;
}

export function createInitialCityState(cityName = 'アオゾラ市', options: CreateCityOptions = {}): CityState {
  const gameMode: GameMode = options.gameMode ?? 'endless';
  const runSeed = options.runSeed ?? options.seed ?? (gameMode === 'challenge' ? Math.floor(Date.now() % 1000000) + 777 : 20261207);
  const terrainSeed = gameMode === 'challenge' ? runSeed : 0;

  const grid: TileState[][] = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    const row: TileState[] = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      row.push(createEmptyTile(x, z, terrainSeed));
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
    funds: START_FUNDS,
    gameMode,
    runSeed,
    grid,
    unlockedSectors,
    taxRates: { ...DEFAULT_TAX_RATES },
    ordinances: { ...DEFAULT_ORDINANCES },
    ordinanceHearings: {},
    ordinanceRepealedDay: {},
    activeOrdinancePool: ['freeTransit', 'ecoConservation', 'beautification'],
    loanBalance: 0,
    achievedMilestones: [],
    unlockedSpecialTools: [],
    activeEvent: null,
    election: {
      nextElectionDay: ELECTION_INTERVAL_DAYS,
      lastApproval: 78,
      lastElectionWon: true,
      taxPenaltyDaysRemaining: 0,
      campaignBoost: 0,
      history: [],
    },
    weather: {
      current: 'clear',
      daysUntilChange: WEATHER_INTERVAL_DAYS,
      happinessPenalty: 0,
    },
    waterbusStopsQueue: {},
    waterbusRoutes: [],
    subwayRoutes: [],
    sisterCities: [],
    brochuresDistributed: 0,
    weddingPostcardCount: 0,
    weddingActiveDays: 0,
    fireworksTonight: false,
    nightHeliActiveDays: 0,
    fireworksHeliActiveDays: 0,
    album: [],
    trackedCitizen: null,
    trackedStudent: null,
    negativeFundsDays: 0,
    bestPopulation: options.bestPopulation ?? 0,
    challengeResult: null,
    rci: { residential: 65, commercial: 35, industrial: 55 },
    metrics: {
      population: 0,
      jobs: 0,
      commercialJobs: 0,
      industrialJobs: 0,
      happiness: 78,
      dissatisfaction: 22,
      approval: 78,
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
      incomeBreakdown: {
        tax: 0,
        waterbusFares: 0,
        airHeliFares: 0,
        sightseeingRevenue: 0,
        fishingHarbor: 0,
        landmarkTickets: 0,
        sisterCityBonusPct: 0,
      },
    },
    activeCarRoutes: [],
    activeTrainRoutes: [],
    revision: 1,
    terrainRevision: 1,
  };

  if (gameMode === 'challenge') {
    const rng = createSeededRng(runSeed);
    state.rci = {
      residential: Math.round(52 + rng() * 28),
      commercial: Math.round(28 + rng() * 24),
      industrial: Math.round(40 + rng() * 26),
    };
  }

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

  // Showcase railway corridor + stations + manually merged 2x1 Medical Center & Residential + Ferris Wheel + Canal/Lightup
  state.unlockedSpecialTools = ['merry_go_round', 'sky_tower', 'opera_house', 'dome_pavilion'];
  setUtil(12, 13, 'garbage_dump');
  setUtil(17, 19, 'hospital');
  setUtil(18, 19, 'hospital');
  setUtil(21, 17, 'ferris_wheel');
  setUtil(21, 14, 'sky_tower');
  setUtil(14, 19, 'merry_go_round');
  for (let x = 5; x <= 23; x++) {
    state.grid[21][x].hasRail = true;
  }
  state.grid[21][14].structure = 'train_station';
  state.grid[21][14].level = 1;
  state.grid[21][14].hasRail = true;
  state.grid[21][14].hasWaterPipe = true;
  state.grid[21][14].hasPowerCable = true;
  state.grid[21][21].structure = 'train_station';
  state.grid[21][21].level = 1;
  state.grid[21][21].hasRail = true;
  state.grid[21][21].hasWaterPipe = true;
  state.grid[21][21].hasPowerCable = true;

  // Light up the river cable-stayed bridge in showcase town
  for (let x = 6; x <= 12; x++) {
    state.grid[20][x].isBridgeLightUp = true;
  }

  mergeBuildingsAt(state, 17, 19, 18, 19);
  mergeBuildingsAt(state, 17, 14, 18, 14);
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

export function isRailTile(tile: TileState): boolean {
  return tile.hasRail || tile.structure === 'train_station';
}

export function computeRailMask(grid: TileState[][], x: number, z: number): number {
  if (!inBounds(x, z) || !isRailTile(grid[z][x])) return 0;
  let mask = 0;
  for (let i = 0; i < DIRS.length; i++) {
    const nx = x + DIRS[i].x;
    const nz = z + DIRS[i].z;
    if (!inBounds(nx, nz)) continue;
    if (isRailTile(grid[nz][nx])) {
      mask |= 1 << i;
    }
  }
  return mask;
}

export function mergeBuildingsAt(
  state: CityState,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { merged: boolean; reason?: string; originX?: number; originZ?: number } {
  const check = canMergeBuildings(state, ax, az, bx, bz);
  if (!check.ok) {
    return { merged: false, reason: check.reason };
  }
  const { originX, originZ, partX, partZ } = check;
  const origin = state.grid[originZ][originX];
  const part = state.grid[partZ][partX];
  const maxLvl = Math.max(1, origin.level, part.level) as 1 | 2 | 3;
  origin.level = maxLvl;
  part.level = maxLvl;
  origin.merged = { role: 'origin', originX, originZ, spanX: 2, spanZ: 1 };
  part.merged = { role: 'part', originX, originZ, spanX: 2, spanZ: 1 };
  state.revision += 1;
  recomputeCityNetworksAndMetrics(state);
  return { merged: true, originX, originZ };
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
  if (tile.hasRail) {
    return Math.floor(TOOL_SPECS.rail_track.cost * 0.5);
  }
  if (tile.hasCanal) {
    return Math.floor(TOOL_SPECS.canal_dig.cost * 0.4);
  }
  if (tile.hasSubwayTunnel) {
    return Math.floor(TOOL_SPECS.subway_tunnel.cost * 0.4);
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

  if (tool === 'merge' || tool === 'inspect') {
    return { totalCost: 0, refund: 0, validCount: 0 };
  }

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

  // Iterative connectivity set for canal drag
  const simulatedCanal = new Set<string>();
  const canDigPreview = (cx: number, cz: number): boolean => {
    if (canDigCanalAt(state.grid, cx, cz)) return true;
    const self = state.grid[cz][cx];
    if (isWaterTile(self) || self.hasCanal || self.zone !== null || self.hasRail || self.elevatedRoad !== null) {
      return false;
    }
    if (self.structure !== 'none' && self.structure !== 'road') return false;
    return DIRS.some((d) => simulatedCanal.has(`${cx + d.x},${cz + d.z}`));
  };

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
        const canPlaceElevated =
          (tile.structure === 'none' || tile.structure === 'road') &&
          tile.elevatedRoad?.elevation !== roadElevation;
        if (canPlaceElevated) {
          const needsEmbed = embedUtilities && (!tile.hasWaterPipe || !tile.hasPowerCable);
          totalCost += getRoadCostForElevation(roadElevation, needsEmbed);
          validCount++;
        }
      }
    } else if (tool === 'rail_track') {
      if (!tile.hasRail && tile.structure !== 'train_station' && (tile.structure === 'none' || tile.structure === 'road')) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'canal_dig') {
      if (canDigPreview(x, z)) {
        simulatedCanal.add(`${x},${z}`);
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'subway_tunnel') {
      if (!tile.hasSubwayTunnel) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'bridge_lightup') {
      if ((tile.elevatedRoad !== null || (tile.structure === 'road' && tile.hasCanal)) && !tile.isBridgeLightUp) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'waterbus_stop') {
      if (
        tile.structure === 'none' &&
        tile.elevatedRoad === null &&
        !tile.hasRail &&
        (isWaterTile(tile) || tile.hasCanal || isWaterAdjacentLand(state.grid, x, z))
      ) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'promenade' || tool === 'cruise_pier' || tool === 'fishing_harbor') {
      if (
        tile.structure === 'none' &&
        tile.elevatedRoad === null &&
        !tile.hasRail &&
        isWaterAdjacentLand(state.grid, x, z)
      ) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'lighthouse') {
      if (
        tile.structure === 'none' &&
        tile.elevatedRoad === null &&
        !tile.hasRail &&
        isOceanAdjacentLand(state.grid, x, z)
      ) {
        totalCost += spec.cost;
        validCount++;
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
      if (!isWaterTile(tile) && !tile.hasCanal && !tile.hasRail && tile.structure === 'none' && tile.elevatedRoad === null && tile.zone !== targetZone) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'dezone') {
      if (tile.zone !== null && tile.structure === 'none') {
        validCount++;
      }
    } else if (tool === 'terrain_raise') {
      if (tile.structure === 'none' && tile.zone === null && !tile.hasRail && !tile.hasCanal && tile.elevatedRoad === null && tile.terrainHeight < 5.2) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'terrain_lower') {
      if (tile.structure === 'none' && tile.zone === null && !tile.hasRail && !tile.hasCanal && tile.elevatedRoad === null && tile.terrainHeight > -1.8) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'terrain_level') {
      if (
        tile.structure === 'none' &&
        tile.zone === null &&
        !tile.hasRail &&
        !tile.hasCanal &&
        tile.elevatedRoad === null &&
        Math.abs(tile.terrainHeight - baseHeight) > 0.04
      ) {
        totalCost += spec.cost;
        validCount++;
      }
    } else if (tool === 'plant_tree') {
      if (
        !isWaterTile(tile) &&
        !tile.hasCanal &&
        tile.structure === 'none' &&
        tile.zone === null &&
        !tile.hasRail &&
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
        tile.hasRail ||
        tile.hasCanal ||
        tile.hasSubwayTunnel ||
        tile.hasWaterPipe ||
        tile.hasPowerCable
      ) {
        totalCost += spec.cost;
        refund += getStructureRefund(tile);
        validCount++;
      }
    } else {
      const allowOverRail = tool === 'train_station' || tool === 'interchange_station';
      if (!isWaterTile(tile) && !tile.hasCanal && tile.structure === 'none' && tile.elevatedRoad === null && (!tile.hasRail || allowOverRail)) {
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
  if (tool === 'inspect' || tool === 'merge' || coords.length === 0) {
    return { applied: false, netCost: 0 };
  }

  if (SPECIAL_LANDMARK_SET.has(tool) && !isSpecialLandmarkToolUnlocked(state, tool)) {
    return {
      applied: false,
      netCost: 0,
      reason: `「${TOOL_SPECS[tool].name}」は定期イベント開催で解放されます（4・10・16・22日目に順次開放）`,
    };
  }

  if (tool === 'wedding_venue' && !hasCruisePierBuilt(state)) {
    return {
      applied: false,
      netCost: 0,
      reason: '「港の式場」は「クルーズ桟橋」を建設すると解放されます',
    };
  }

  if (tool === 'campaign_stage') {
    const campCheck = canBuildCampaignStage(state);
    if (!campCheck.ok) {
      return {
        applied: false,
        netCost: 0,
        reason: campCheck.reason,
      };
    }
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
    if (tool === 'canal_dig') {
      return { applied: false, netCost: 0, reason: '海・川・既存運河に接続する陸地タイルを選択してください（孤立掘削不可）' };
    }
    if (tool === 'lighthouse') {
      return { applied: false, netCost: 0, reason: '海辺・海岸に隣接する陸地タイルのみ設置できます' };
    }
    if (tool === 'promenade' || tool === 'cruise_pier' || tool === 'fishing_harbor') {
      return { applied: false, netCost: 0, reason: '海・川・運河に隣接する水辺タイルのみ設置できます' };
    }
    if (tool === 'waterbus_stop') {
      return { applied: false, netCost: 0, reason: '川・海・運河の水上または水辺タイルに設置してください' };
    }
    if (tool === 'bridge_lightup') {
      return { applied: false, netCost: 0, reason: 'ライトアップ対象の高架橋または運河橋を選択してください' };
    }
    const hitWater = coords.some((c) => inBounds(c.x, c.z) && (isWaterTile(state.grid[c.z][c.x]) || state.grid[c.z][c.x].hasCanal));
    return {
      applied: false,
      netCost: 0,
      reason: hitWater
        ? '水上には地上建設できません（+10m高架橋・水道管・水上施設をご使用ください）'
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
    } else if (tool === 'rail_track') {
      if (!tile.hasRail && tile.structure !== 'train_station' && (tile.structure === 'none' || tile.structure === 'road')) {
        if (tile.structure === 'none') tile.zone = null;
        tile.hasRail = true;
        changed = true;
      }
    } else if (tool === 'canal_dig') {
      if (canDigCanalAt(state.grid, x, z)) {
        tile.hasCanal = true;
        tile.zone = null;
        tile.treeDensity = 0;
        changed = true;
      }
    } else if (tool === 'subway_tunnel') {
      if (!tile.hasSubwayTunnel) {
        tile.hasSubwayTunnel = true;
        changed = true;
      }
    } else if (tool === 'bridge_lightup') {
      if ((tile.elevatedRoad !== null || (tile.structure === 'road' && tile.hasCanal)) && !tile.isBridgeLightUp) {
        tile.isBridgeLightUp = true;
        changed = true;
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
      if (!isWaterTile(tile) && !tile.hasCanal && !tile.hasRail && tile.structure === 'none' && tile.elevatedRoad === null && tile.zone !== targetZone) {
        tile.zone = targetZone;
        changed = true;
      }
    } else if (tool === 'dezone') {
      if (tile.zone !== null && tile.structure === 'none') {
        tile.zone = null;
        changed = true;
      }
    } else if (tool === 'terrain_raise') {
      if (tile.structure === 'none' && tile.zone === null && !tile.hasRail && !tile.hasCanal && tile.elevatedRoad === null && tile.terrainHeight < 5.2) {
        tile.terrainHeight = Number(Math.min(5.2, tile.terrainHeight + 0.8).toFixed(2));
        if (!isWaterTile(tile) && tile.treeDensity === 0) tile.treeDensity = 1;
        changed = true;
        terrainChanged = true;
      }
    } else if (tool === 'terrain_lower') {
      if (tile.structure === 'none' && tile.zone === null && !tile.hasRail && !tile.hasCanal && tile.elevatedRoad === null && tile.terrainHeight > -1.8) {
        tile.terrainHeight = Number(Math.max(-1.8, tile.terrainHeight - 0.8).toFixed(2));
        if (isWaterTile(tile)) tile.treeDensity = 0;
        changed = true;
        terrainChanged = true;
      }
    } else if (tool === 'terrain_level') {
      if (
        tile.structure === 'none' &&
        tile.zone === null &&
        !tile.hasRail &&
        !tile.hasCanal &&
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
        !tile.hasCanal &&
        tile.structure === 'none' &&
        tile.zone === null &&
        !tile.hasRail &&
        tile.elevatedRoad === null &&
        tile.treeDensity < 2
      ) {
        tile.treeDensity = 2;
        changed = true;
      }
    } else if (tool === 'bulldoze') {
      if (tile.elevatedRoad !== null) {
        tile.elevatedRoad = null;
        tile.isBridgeLightUp = false;
        changed = true;
      } else if (tile.structure !== 'none' || tile.zone !== null) {
        if (tile.structure === 'train_station' || tile.structure === 'interchange_station') {
          tile.hasRail = false;
        }
        if (tile.merged) {
          const ox = tile.merged.originX;
          const oz = tile.merged.originZ;
          if (inBounds(ox, oz)) state.grid[oz][ox].merged = null;
          if (inBounds(ox + 1, oz)) state.grid[oz][ox + 1].merged = null;
        }
        tile.structure = 'none';
        tile.zone = null;
        tile.level = 0;
        tile.ruined = false;
        tile.unservicedDays = 0;
        tile.upgradeProgress = 0;
        tile.occupants = 0;
        tile.trafficLoad = 0;
        tile.congested = false;
        tile.merged = null;
        tile.isBridgeLightUp = false;
        changed = true;
      } else if (tile.hasRail) {
        tile.hasRail = false;
        changed = true;
      } else if (tile.hasCanal) {
        tile.hasCanal = false;
        tile.isBridgeLightUp = false;
        changed = true;
      } else if (tile.hasSubwayTunnel) {
        tile.hasSubwayTunnel = false;
        changed = true;
      } else if (tile.hasWaterPipe || tile.hasPowerCable) {
        tile.hasWaterPipe = false;
        tile.hasPowerCable = false;
        changed = true;
      }
    } else if (tool === 'waterbus_stop') {
      if (
        tile.structure === 'none' &&
        tile.elevatedRoad === null &&
        !tile.hasRail &&
        (isWaterTile(tile) || tile.hasCanal || isWaterAdjacentLand(state.grid, x, z))
      ) {
        tile.zone = null;
        tile.structure = 'waterbus_stop';
        tile.level = 1;
        tile.ruined = false;
        tile.hasWaterPipe = true;
        tile.hasPowerCable = true;
        changed = true;
      }
    } else if (tool === 'promenade' || tool === 'cruise_pier' || tool === 'fishing_harbor') {
      if (
        tile.structure === 'none' &&
        tile.elevatedRoad === null &&
        !tile.hasRail &&
        isWaterAdjacentLand(state.grid, x, z)
      ) {
        tile.zone = null;
        tile.structure = tool;
        tile.level = 1;
        tile.ruined = false;
        tile.treeDensity = 0;
        tile.hasWaterPipe = true;
        tile.hasPowerCable = true;
        changed = true;
      }
    } else if (tool === 'lighthouse') {
      if (
        tile.structure === 'none' &&
        tile.elevatedRoad === null &&
        !tile.hasRail &&
        isOceanAdjacentLand(state.grid, x, z)
      ) {
        tile.zone = null;
        tile.structure = 'lighthouse';
        tile.level = 1;
        tile.ruined = false;
        tile.treeDensity = 0;
        tile.hasWaterPipe = true;
        tile.hasPowerCable = true;
        changed = true;
      }
    } else {
      const allowOverRail = tool === 'train_station' || tool === 'interchange_station';
      if (!isWaterTile(tile) && !tile.hasCanal && tile.structure === 'none' && tile.elevatedRoad === null && (!tile.hasRail || allowOverRail)) {
        tile.zone = null;
        tile.structure = tool as StructureType;
        tile.level = 1;
        tile.ruined = false;
        tile.unservicedDays = 0;
        tile.upgradeProgress = 0;
        if (spec.powerOutput > 0) tile.hasPowerCable = true;
        if (spec.waterOutput > 0) tile.hasWaterPipe = true;
        if (tool === 'train_station' || tool === 'interchange_station') tile.hasRail = true;
        if (tool === 'subway_station' || tool === 'interchange_station') tile.hasSubwayTunnel = true;
        if (tool === 'flower_garden' || tool === 'airport' || tool === 'heliport' || tool === 'wedding_venue') {
          tile.treeDensity = 0;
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
    if (
      spec.category === 'road' ||
      spec.category === 'canal' ||
      spec.category === 'subway' ||
      tool === 'bulldoze' ||
      tool === 'rail_track' ||
      tool === 'train_station'
    ) {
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
  applyDefault12FieldsToCity(state, state.bestPopulation ?? 0);

  // 1. Update road masks, rail masks, canal/subway masks, validate manual horizontal merges, and clear transient flags
  cleanupInvalidMerges(grid);

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      tile.roadMask = computeRoadMask(grid, x, z);
      tile.railMask = computeRailMask(grid, x, z);
      tile.canalMask = computeCanalMask(grid, x, z);
      tile.subwayMask = computeSubwayMask(grid, x, z);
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
      tile.hasWasteService = true;
      tile.landValue = 40;
      tile.pollution = 0;

      if (tile.structure !== 'road' && tile.structure !== 'none') {
        for (const d of DIRS) {
          const nx = x + d.x;
          const nz = z + d.z;
          if (inBounds(nx, nz) && (grid[nz][nx].structure === 'road' || grid[nz][nx].elevatedRoad?.elevation === 1)) {
            tile.hasRoadAccess = true;
            break;
          }
        }
      } else if (tile.zone && tile.structure === 'none') {
        for (const d of DIRS) {
          const nx = x + d.x;
          const nz = z + d.z;
          if (inBounds(nx, nz) && (grid[nz][nx].structure === 'road' || grid[nz][nx].elevatedRoad?.elevation === 1)) {
            tile.hasRoadAccess = true;
            break;
          }
        }
      }
    }
  }

  // Allow 2-tile-deep zoned blocks & merged pairs to share road access
  const directAccess: boolean[][] = Array.from({ length: GRID_SIZE }, (_, zz) =>
    Array.from({ length: GRID_SIZE }, (__, xx) => grid[zz][xx].hasRoadAccess),
  );
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (!tile.zone || tile.hasRoadAccess) continue;
      for (const d of DIRS) {
        const nx = x + d.x;
        const nz = z + d.z;
        if (inBounds(nx, nz) && directAccess[nz][nx] && grid[nz][nx].zone === tile.zone) {
          tile.hasRoadAccess = true;
          break;
        }
      }
    }
  }

  // 2. Underground Pipe & Cable Network BFS
  const powerQueue: GridCoord[] = [];
  const waterQueue: GridCoord[] = [];
  let powerProduced = 0;
  let waterProducedRaw = 0;

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (tile.structure === 'none' || tile.structure === 'road' || tile.ruined) continue;
      const lvl = Math.max(1, Math.min(3, tile.level || 1)) as 1 | 2 | 3;
      const spec = TOOL_SPECS[tile.structure as ToolId];
      if (!spec) continue;
      if (spec.powerOutput > 0) {
        powerProduced += Math.round(spec.powerOutput * FACILITY_OUTPUT_MULT[lvl]);
        tile.hasPowerCable = true;
        tile.connectedToPowerGrid = true;
        powerQueue.push({ x, z });
      }
      if (spec.waterOutput > 0) {
        waterProducedRaw += Math.round(spec.waterOutput * FACILITY_OUTPUT_MULT[lvl]);
        tile.hasWaterPipe = true;
        tile.connectedToWaterGrid = true;
        waterQueue.push({ x, z });
      }
    }
  }

  const ordinances = state.ordinances ?? DEFAULT_ORDINANCES;
  const taxRates = state.taxRates ?? DEFAULT_TAX_RATES;
  const ecoMult = getOrdinanceEffectMultiplier(state, 'ecoConservation');
  const waterSaveMult = getOrdinanceEffectMultiplier(state, 'waterSaving');
  const freeTransitMult = getOrdinanceEffectMultiplier(state, 'freeTransit');
  const beautyOrdMult = getOrdinanceEffectMultiplier(state, 'beautification');

  const droughtPenaltyFactor =
    state.weather?.current === 'drought'
      ? ordinances.waterSaving
        ? 1 - 0.08 * (2 - waterSaveMult)
        : 0.84
      : 1;
  const waterProduced = Math.round(waterProducedRaw * droughtPenaltyFactor);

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

        if ((nt.structure !== 'none' && nt.structure !== 'road') || nt.zone !== null) {
          nt[gridFlag] = true;
        }
      }
    }
  };

  bfsConduit(powerQueue, 'hasPowerCable', 'connectedToPowerGrid');
  bfsConduit(waterQueue, 'hasWaterPipe', 'connectedToWaterGrid');

  const shareUtilityOneHop = (gridFlag: 'connectedToPowerGrid' | 'connectedToWaterGrid') => {
    const snap: boolean[][] = Array.from({ length: GRID_SIZE }, (_, zz) =>
      Array.from({ length: GRID_SIZE }, (__, xx) => grid[zz][xx][gridFlag]),
    );
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const t = grid[z][x];
        if (t[gridFlag] || t.structure === 'road' || (t.structure === 'none' && !t.zone)) continue;
        for (const d of DIRS) {
          const nx = x + d.x;
          const nz = z + d.z;
          if (inBounds(nx, nz) && snap[nz][nx] && (grid[nz][nx].zone !== null || (grid[nz][nx].structure !== 'none' && grid[nz][nx].structure !== 'road'))) {
            t[gridFlag] = true;
            break;
          }
        }
      }
    }
  };
  shareUtilityOneHop('connectedToPowerGrid');
  shareUtilityOneHop('connectedToWaterGrid');

  // 3. Tally consumption and determine actual supply
  const ecoDiscount = ordinances.ecoConservation ? 1 - 0.15 * ecoMult : 1;
  const waterSavingDiscount = ordinances.waterSaving ? 1 - 0.18 * waterSaveMult : 1;
  const waterDiscount = ecoDiscount * waterSavingDiscount;

  let powerConsumed = 0;
  let waterConsumed = 0;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      powerConsumed += getBuildingPowerUse(tile, ecoDiscount);
      waterConsumed += getBuildingWaterUse(tile, waterDiscount);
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

  // Recompute waterbus and subway networks based on latest powered stops/stations
  state.waterbusRoutes = computeWaterbusRoutes(state);
  state.subwayRoutes = computeSubwayRoutes(state);

  // 4. Land value & pollution field (plus water/canal/elevation/forest bonus)
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (tile.treeDensity === 2) {
        tile.landValue += 8;
      }
      if (tile.terrainHeight > 0.8) {
        tile.landValue += Math.min(10, Math.round((tile.terrainHeight - 0.8) * 3));
      }
      let nearWater = false;
      for (let dz = -2; dz <= 2 && !nearWater; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (inBounds(x + dx, z + dz)) {
            const nt = grid[z + dz][x + dx];
            if (isWaterTile(nt) || nt.hasCanal) {
              nearWater = true;
              break;
            }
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
          const mergeBonus = src.structure === 'hospital' && src.merged ? 1.35 : 1;
          spec = {
            landValueBoost: Math.round(raw.landValueBoost * effMult * mergeBonus),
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

  // Track civic health, education, safety, sewage, lighthouses & waste coverage
  const hospitals: Array<{ cx: number; cz: number; lvl: 1 | 2 | 3; area: number }> = [];
  const schools: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const universities: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const libraries: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const policeStations: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const fireStations: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const cityHalls: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const lighthouses: Array<{ x: number; z: number }> = [];
  const attractions: Array<{
    x: number;
    z: number;
    lvl: 1 | 2 | 3;
    kind: 'stadium' | 'ferris_wheel' | 'merry_go_round' | 'botanical_garden' | 'clock_tower' | 'sky_tower' | 'opera_house' | 'dome_pavilion';
  }> = [];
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
        const mergeScale = t.merged?.spanX === 2 ? 1.35 : 1;
        wasteCapacity += Math.round((lvl === 1 ? 120 : lvl === 2 ? 260 : 480) * mergeScale);
      } else if (t.structure === 'sewage_plant' && t.hasPower) {
        sewagePlants.push({ x, z, lvl });
      }
      if (t.hasPower && t.hasWater) {
        if (t.structure === 'hospital' && (!t.merged || t.merged.role === 'origin')) {
          const area = t.merged ? t.merged.spanX * t.merged.spanZ : 1;
          const cx = t.merged ? x + (t.merged.spanX - 1) * 0.5 : x;
          const cz = t.merged ? z + (t.merged.spanZ - 1) * 0.5 : z;
          hospitals.push({ cx, cz, lvl, area });
        } else if (t.structure === 'school') schools.push({ x, z, lvl });
        else if (t.structure === 'university') universities.push({ x, z, lvl });
        else if (t.structure === 'library') libraries.push({ x, z, lvl });
        else if (t.structure === 'police_station') policeStations.push({ x, z, lvl });
        else if (t.structure === 'fire_station') fireStations.push({ x, z, lvl });
        else if (t.structure === 'city_hall') cityHalls.push({ x, z, lvl });
        else if (t.structure === 'lighthouse') lighthouses.push({ x, z });
        else if (
          t.structure === 'stadium' ||
          t.structure === 'ferris_wheel' ||
          t.structure === 'merry_go_round' ||
          t.structure === 'botanical_garden' ||
          t.structure === 'clock_tower' ||
          t.structure === 'sky_tower' ||
          t.structure === 'opera_house' ||
          t.structure === 'dome_pavilion'
        ) {
          attractions.push({ x, z, lvl, kind: t.structure });
        }
      }
    }
  }

  // First pass on zone tiles: compute occupants (2x1 manual merged buildings yield 1.35x per tile => 2.7x > 2x)
  let population = 0;
  let commercialJobs = 0;
  let industrialJobs = 0;
  let potentialZoneWasteRaw = 0;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (tile.structure !== 'residential' && tile.structure !== 'commercial' && tile.structure !== 'industrial') {
        continue;
      }
      const isMergedPair = Boolean(tile.merged && tile.merged.spanX === 2);
      const mergeOccMult = isMergedPair ? (tile.merged!.spanZ === 2 ? 1.5 : 1.35) : 1;
      const baseOcc = getOccupantsForBuilding(tile.structure, tile.level, tile.ruined);
      tile.occupants = Math.round(baseOcc * mergeOccMult);
      const potBase = getOccupantsForBuilding(tile.structure, tile.level, false);
      const potOcc = Math.round(potBase * mergeOccMult);
      const wasteWeight = tile.structure === 'residential' ? 0.45 : tile.structure === 'commercial' ? 0.25 : 0.4;
      potentialZoneWasteRaw += potOcc * wasteWeight;
      if (!tile.ruined) {
        if (tile.structure === 'residential') population += tile.occupants;
        else if (tile.structure === 'commercial') commercialJobs += tile.occupants;
        else if (tile.structure === 'industrial') industrialJobs += tile.occupants;
      }
    }
  }

  const jobs = commercialJobs + industrialJobs;
  const wasteProduced = Math.round(
    (population * 0.45 + commercialJobs * 0.25 + industrialJobs * 0.4) * ecoDiscount,
  );
  const effectiveWasteRequirement = Math.max(
    wasteProduced,
    Math.round(potentialZoneWasteRaw * ecoDiscount),
  );
  const wasteServiceOk = effectiveWasteRequirement === 0 || wasteCapacity >= effectiveWasteRequirement;

  const isNightHour = state.hour >= 19 || state.hour <= 5;
  const ecoPollutionMult = ordinances.ecoConservation ? 1 - 0.2 * ecoMult : 1;
  const beautyBonus = ordinances.beautification ? Math.round(8 * beautyOrdMult) : 0;

  // Apply congestion, waste stench, night lighthouse glow, & pollution impact on land value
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
      const isZoneBldg =
        tile.structure === 'residential' || tile.structure === 'commercial' || tile.structure === 'industrial';
      if (isZoneBldg && !wasteServiceOk) {
        tile.hasWasteService = false;
        if (!tile.ruined) {
          tile.pollution += 18;
        }
      }
      const rainSewagePenalty = state.weather?.current === 'heavy_rain' && sewagePlants.length === 0 ? 4 : 0;
      tile.pollution = Math.max(
        0,
        Math.min(100, Math.round((tile.pollution + rainSewagePenalty) * ecoPollutionMult)),
      );
      let lighthouseLvBonus = 0;
      if (isNightHour && lighthouses.length > 0) {
        for (const lh of lighthouses) {
          if (Math.hypot(lh.x - x, lh.z - z) <= LIGHTHOUSE_RADIUS) {
            lighthouseLvBonus = 10;
            break;
          }
        }
      }
      tile.landValue = Math.max(
        5,
        Math.min(
          100,
          Math.round(tile.landValue + beautyBonus + lighthouseLvBonus - tile.pollution * 0.75 - (adjCongestion > 65 ? 12 : 0)),
        ),
      );
    }
  }

  // 5. Aggregate Happiness, Taxes & Upkeep
  let zoneTaxIncome = 0;
  let dailyUpkeep = 0;
  let congestedRoads = 0;
  let ruinedBuildings = 0;
  let happinessSum = 0;
  let happinessCount = 0;

  const hasCityHall = cityHalls.length > 0;
  const hasAnyPolice = policeStations.length > 0;
  const hasAnyFire = fireStations.length > 0;
  const hasAnyHospital = hospitals.length > 0;
  const hasAnySewage = sewagePlants.length > 0;
  const cityHallEfficiencyMult = hasCityHall ? 1.08 : 1;

  const waterbusLoopBoost = getWaterbusLoopHappinessBoost(state);
  const heliBoost = getHeliHappinessBoost(state);
  const nightTourismHappy = ordinances.nightTourism
    ? Math.round(4 * getOrdinanceEffectMultiplier(state, 'nightTourism'))
    : 0;
  const weather = state.weather?.current ?? 'clear';
  const weatherPenalty =
    weather === 'drought'
      ? waterProduced - waterConsumed * 1.15 < 0
        ? ordinances.waterSaving
          ? 5
          : 10
        : 2
      : weather === 'heavy_rain'
        ? sewagePlants.length === 0 && population >= 40
          ? 8
          : 2
        : 0;

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (tile.elevatedRoad) {
        dailyUpkeep += getRoadUpkeepForElevation(tile.elevatedRoad.elevation);
        if (tile.elevatedRoad.congested) congestedRoads++;
      }
      if (tile.isBridgeLightUp) {
        dailyUpkeep += 6;
      }
      if (tile.hasSubwayTunnel) {
        dailyUpkeep += Math.max(1, Math.round(SUBWAY_UPKEEP * 10));
      }
      if (tile.structure === 'road') {
        dailyUpkeep += getRoadUpkeepForElevation(0);
        if (tile.hasRail) dailyUpkeep += TOOL_SPECS.rail_track.upkeep;
        if (tile.hasCanal) dailyUpkeep += CANAL_UPKEEP;
        if (tile.congested) congestedRoads++;
        continue;
      }
      if (tile.structure === 'none') {
        if (tile.hasRail) dailyUpkeep += TOOL_SPECS.rail_track.upkeep;
        if (tile.hasCanal) dailyUpkeep += CANAL_UPKEEP;
        continue;
      }

      if (tile.structure === 'residential' || tile.structure === 'commercial' || tile.structure === 'industrial') {
        let happy = 62;
        if (tile.hasPower) happy += 10;
        else happy -= 30;
        if (tile.hasWater) happy += 10;
        else happy -= 30;
        if (tile.hasWasteService) happy += 4;
        else happy -= 28;

        happy += Math.round((tile.landValue - 40) * 0.42);
        if (tile.structure === 'residential') {
          happy -= Math.round(tile.pollution * 0.65);
        } else {
          happy -= Math.round(tile.pollution * 0.25);
        }
        if (ordinances.freeTransit) happy += Math.round(6 * freeTransitMult);
        if (ordinances.beautification) happy += Math.round(5 * beautyOrdMult);
        happy += nightTourismHappy;
        happy += waterbusLoopBoost;
        happy += heliBoost;
        happy += getWeddingTileHappinessBoost(state, x, z);
        happy -= weatherPenalty;

        if (isNightHour && lighthouses.length > 0) {
          for (const lh of lighthouses) {
            if (Math.hypot(lh.x - x, lh.z - z) <= LIGHTHOUSE_RADIUS) {
              happy += LIGHTHOUSE_NIGHT_HAPPINESS_BOOST;
              break;
            }
          }
        }

        let bestHospBonus = 0;
        for (const h of hospitals) {
          const rad = 6.5 + (h.lvl - 1) * 1.2 + (h.area >= 4 ? 4.5 : h.area >= 2 ? 2.2 : 0);
          if (Math.hypot(h.cx - x, h.cz - z) <= rad) {
            const baseB = h.lvl === 3 ? 22 : h.lvl === 2 ? 15 : 10;
            const mergeB = h.area >= 4 ? 10 : h.area >= 2 ? 5 : 0;
            bestHospBonus = Math.max(bestHospBonus, baseB + mergeB);
          }
        }
        if (bestHospBonus > 0) happy += bestHospBonus;
        else if (population >= 90 && !hasAnyHospital) happy -= 12;

        let bestSchoolBonus = 0;
        for (const s of schools) {
          if (Math.hypot(s.x - x, s.z - z) <= 5.5 + (s.lvl - 1)) {
            bestSchoolBonus = Math.max(bestSchoolBonus, s.lvl === 3 ? 13 : s.lvl === 2 ? 9 : 6);
          }
        }
        happy += bestSchoolBonus;

        let bestUniBonus = 0;
        let uniTaxMult = 1;
        for (const u of universities) {
          if (Math.hypot(u.x - x, u.z - z) <= 7.5 + (u.lvl - 1) * 1.5) {
            bestUniBonus = Math.max(bestUniBonus, u.lvl === 3 ? 18 : u.lvl === 2 ? 14 : 10);
            uniTaxMult = Math.max(uniTaxMult, u.lvl === 3 ? 1.26 : u.lvl === 2 ? 1.2 : 1.14);
          }
        }
        happy += bestUniBonus;

        let bestLibBonus = 0;
        for (const lb of libraries) {
          if (Math.hypot(lb.x - x, lb.z - z) <= 5 + (lb.lvl - 1) * 1.2) {
            bestLibBonus = Math.max(bestLibBonus, lb.lvl === 3 ? 14 : lb.lvl === 2 ? 11 : 7);
          }
        }
        happy += bestLibBonus;

        let bestPoliceBonus = 0;
        for (const p of policeStations) {
          if (Math.hypot(p.x - x, p.z - z) <= 6 + (p.lvl - 1) * 1.4) {
            bestPoliceBonus = Math.max(bestPoliceBonus, p.lvl === 3 ? 14 : p.lvl === 2 ? 10 : 7);
          }
        }
        if (bestPoliceBonus > 0) happy += bestPoliceBonus;
        else if (population >= 40 && !hasAnyPolice) happy -= 10;

        let bestFireBonus = 0;
        for (const f of fireStations) {
          if (Math.hypot(f.x - x, f.z - z) <= 6 + (f.lvl - 1) * 1.4) {
            bestFireBonus = Math.max(bestFireBonus, f.lvl === 3 ? 13 : f.lvl === 2 ? 9 : 6);
          }
        }
        if (bestFireBonus > 0) happy += bestFireBonus;
        else if (population >= 60 && !hasAnyFire) happy -= 10;

        let bestCityHallBonus = 0;
        for (const ch of cityHalls) {
          if (Math.hypot(ch.x - x, ch.z - z) <= 8.5 + (ch.lvl - 1) * 2) {
            bestCityHallBonus = Math.max(bestCityHallBonus, ch.lvl === 3 ? 16 : ch.lvl === 2 ? 12 : 8);
          }
        }
        happy += bestCityHallBonus;

        let attractionBonus = 0;
        for (const at of attractions) {
          const rad =
            at.kind === 'sky_tower' || at.kind === 'stadium'
              ? 7.5 + (at.lvl - 1) * 1.5
              : 6 + (at.lvl - 1) * 1.2;
          if (Math.hypot(at.x - x, at.z - z) <= rad) {
            const b =
              at.kind === 'ferris_wheel' ||
              at.kind === 'merry_go_round' ||
              at.kind === 'sky_tower' ||
              at.kind === 'opera_house'
                ? at.lvl === 3 ? 20 : at.lvl === 2 ? 15 : 11
                : at.lvl === 3 ? 15 : at.lvl === 2 ? 11 : 7;
            attractionBonus = Math.max(attractionBonus, b);
          }
        }
        happy += attractionBonus;
        if (state.activeEvent && state.activeEvent.daysRemaining > 0) {
          happy += 5;
        }

        if (tile.hasWater && sewagePlants.length > 0) {
          let bestSewageBonus = 4;
          for (const sw of sewagePlants) {
            if (Math.hypot(sw.x - x, sw.z - z) <= 7 + sw.lvl * 1.5) {
              bestSewageBonus = Math.max(bestSewageBonus, sw.lvl === 3 ? 11 : sw.lvl === 2 ? 8 : 5);
            }
          }
          happy += bestSewageBonus;
        } else if (population >= 100 && !hasAnySewage) {
          happy -= 10;
        }

        const zoneTax = taxRates[tile.structure];
        if (zoneTax > 9) {
          happy -= Math.round((zoneTax - 9) * 3.4);
        } else if (zoneTax < 9) {
          happy += Math.round((9 - zoneTax) * 2.0);
        }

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
        tile.happiness = tile.ruined ? 10 : Math.max(5, Math.min(100, happy));
        const computedHappy = Math.max(5, Math.min(100, happy));
        if (tile.ruined) {
          ruinedBuildings++;
          if (tile.hasPower && tile.hasWater && tile.hasWasteService && computedHappy >= 30) {
            tile.happiness = computedHappy;
          }
          happinessSum += tile.happiness;
          happinessCount++;
          continue;
        }
        happinessSum += tile.happiness;
        happinessCount++;

        const efficiency = nearCongestion ? 0.78 : 1;
        const happyMult = 0.65 + (tile.happiness / 100) * 0.55;
        const taxMult = zoneTax / 9;
        const megaTaxMult =
          tile.merged && tile.merged.spanX === 2
            ? tile.merged.spanZ === 2
              ? 1.55
              : 1.35
            : 1;

        if (tile.structure === 'residential') {
          zoneTaxIncome += Math.round(
            (tile.level === 1 ? 14 : tile.level === 2 ? 42 : 95) *
              happyMult *
              efficiency *
              taxMult *
              megaTaxMult *
              uniTaxMult *
              cityHallEfficiencyMult,
          );
        } else if (tile.structure === 'commercial') {
          zoneTaxIncome += Math.round(
            (tile.level === 1 ? 18 : tile.level === 2 ? 52 : 118) *
              happyMult *
              efficiency *
              taxMult *
              megaTaxMult *
              uniTaxMult *
              cityHallEfficiencyMult,
          );
        } else if (tile.structure === 'industrial') {
          zoneTaxIncome += Math.round(
            (tile.level === 1 ? 20 : tile.level === 2 ? 56 : 120) *
              efficiency *
              taxMult *
              megaTaxMult *
              cityHallEfficiencyMult,
          );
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

  for (const r of state.waterbusRoutes ?? []) {
    dailyUpkeep += Math.round(WATERBUS_UPKEEP * r.path.length);
  }
  if (ordinances.freeTransit) dailyUpkeep += 25;
  if (ordinances.ecoConservation) dailyUpkeep += 20;
  if (ordinances.beautification) dailyUpkeep += 30;
  if (ordinances.waterSaving) dailyUpkeep += 18;
  if (ordinances.nightTourism) dailyUpkeep += 28;
  if ((state.loanBalance ?? 0) > 0) {
    dailyUpkeep += Math.round((state.loanBalance / LOAN_UNIT_AMOUNT) * LOAN_UNIT_INTEREST);
  }

  const wastePenalty = !wasteServiceOk ? 6 : 0;
  const avgHappiness = happinessCount > 0 ? Math.max(5, Math.round(happinessSum / happinessCount) - wastePenalty) : 78;
  const dissatisfaction = Math.max(0, Math.min(100, 100 - avgHappiness));

  if ((state.election?.taxPenaltyDaysRemaining ?? 0) > 0) {
    zoneTaxIncome = Math.round(zoneTaxIncome * 0.5);
  }

  state.rci = calculateRCIDemand(population, commercialJobs, industrialJobs, avgHappiness, taxRates);
  state.metrics = {
    population,
    jobs,
    commercialJobs,
    industrialJobs,
    happiness: avgHappiness,
    dissatisfaction,
    approval: state.metrics?.approval ?? 78,
    powerProduced,
    powerConsumed,
    waterProduced,
    waterConsumed,
    wasteProduced,
    wasteCapacity,
    dailyTaxIncome: zoneTaxIncome,
    dailyUpkeep,
    dailyNetIncome: zoneTaxIncome - dailyUpkeep,
    congestedRoads,
    ruinedBuildings,
    incomeBreakdown: state.metrics?.incomeBreakdown ?? {
      tax: zoneTaxIncome,
      waterbusFares: 0,
      airHeliFares: 0,
      sightseeingRevenue: 0,
      fishingHarbor: 0,
      landmarkTickets: 0,
      sisterCityBonusPct: 0,
    },
  };

  const tourism = computeDailySystemsAndTourism(state);
  const totalDailyIncome =
    zoneTaxIncome +
    tourism.waterbusFares +
    tourism.airHeliFares +
    tourism.sightseeingRevenue +
    tourism.fishingHarbor +
    tourism.landmarkTickets;

  state.metrics.approval = tourism.approval;
  state.metrics.dailyTaxIncome = totalDailyIncome;
  state.metrics.dailyNetIncome = totalDailyIncome - dailyUpkeep;
  state.metrics.incomeBreakdown = {
    tax: zoneTaxIncome,
    waterbusFares: tourism.waterbusFares,
    airHeliFares: tourism.airHeliFares,
    sightseeingRevenue: tourism.sightseeingRevenue,
    fishingHarbor: tourism.fishingHarbor,
    landmarkTickets: tourism.landmarkTickets,
    sisterCityBonusPct: tourism.sisterCityBonusPct,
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
  const happyOffset = (happiness - 60) * 0.45;
  const dissatPenalty = Math.max(0, 42 - happiness) * 1.35;

  const jobRatioDiff = Math.max(-22, totalJobs * 1.15 - population);
  const rRaw =
    (population === 0 && totalJobs === 0 ? 68 : 28 + jobRatioDiff * 0.9 + happyOffset - dissatPenalty) +
    (9 - taxRates.residential) * 4.5;

  const targetCom = population * 0.42 + industrialJobs * 0.2;
  const comDiff = Math.max(-18, targetCom - commercialJobs);
  const cRaw =
    (population === 0 ? 38 : 24 + comDiff * 1.25 + happyOffset * 0.55 - dissatPenalty * 0.7) +
    (9 - taxRates.commercial) * 4.5;

  const targetInd = commercialJobs * 0.8 + population * 0.28;
  const indDiff = Math.max(-18, targetInd - industrialJobs);
  const iRaw =
    (population === 0 && totalJobs === 0 ? 58 : 24 + indDiff * 1.15 + happyOffset * 0.2 - dissatPenalty * 0.3) +
    (9 - taxRates.industrial) * 4.2;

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

function findExactRoadPath(
  grid: TileState[][],
  start: GridCoord,
  goal: GridCoord,
): RoadGraphNode[] | null {
  bfsGoalCounter++;
  if (bfsGoalCounter > 1_000_000_000) {
    bfsGoalStamp.fill(0);
    bfsGoalCounter = 1;
  }
  const mark = bfsGoalCounter;
  bfsGoalStamp[goal.z * GRID_SIZE + goal.x] = mark;
  return findShortestRoadPath(grid, start, mark);
}

let bfsGoalCounter = 1;

function findShortestRailPath(grid: TileState[][], start: GridCoord, goal: GridCoord): GridCoord[] | null {
  if (!isRailTile(grid[start.z][start.x]) || !isRailTile(grid[goal.z][goal.x])) return null;
  const layerSize = GRID_SIZE * GRID_SIZE;
  const visited = new Uint8Array(layerSize);
  const parent = new Int32Array(layerSize).fill(-1);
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
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d].x;
      const nz = cz + DIRS[d].z;
      if (!inBounds(nx, nz) || !isRailTile(grid[nz][nx])) continue;
      const nIdx = nz * GRID_SIZE + nx;
      if (!visited[nIdx]) {
        visited[nIdx] = 1;
        parent[nIdx] = cur;
        queue.push(nIdx);
      }
    }
  }

  if (!found) return null;
  const path: GridCoord[] = [];
  let cursor = goalIdx;
  while (cursor !== -1) {
    const z = Math.floor(cursor / GRID_SIZE);
    const x = cursor - z * GRID_SIZE;
    path.push({ x, z });
    cursor = parent[cursor];
  }
  path.reverse();
  return path;
}

export function updateTrafficAndRoutes(state: CityState): void {
  const { grid } = state;
  const originMap = new Map<number, { road: GridCoord; weight: number }>();
  const workRoadNodes: GridCoord[] = [];
  const parkingRoadNodes: GridCoord[] = [];
  const busDepots: Array<{ x: number; z: number; level: 1 | 2 | 3 }> = [];
  const trainStations: Array<{ x: number; z: number; level: 1 | 2 | 3; powered: boolean }> = [];
  const subwayStations: Array<{ x: number; z: number; level: 1 | 2 | 3; isInterchange: boolean }> = [];
  const waterbusStops: Array<{ x: number; z: number }> = [];
  const parkingLots: Array<{ x: number; z: number; level: 1 | 2 | 3; isPlaza: boolean }> = [];

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      const lvl = Math.max(1, Math.min(3, t.level || 1)) as 1 | 2 | 3;
      if (t.structure === 'bus_depot' && !t.ruined) {
        busDepots.push({ x, z, level: lvl });
      } else if (t.structure === 'train_station' && !t.ruined) {
        trainStations.push({ x, z, level: lvl, powered: t.hasPower && t.hasWater });
      } else if ((t.structure === 'subway_station' || t.structure === 'interchange_station') && !t.ruined) {
        subwayStations.push({ x, z, level: lvl, isInterchange: t.structure === 'interchange_station' });
      } else if (t.structure === 'waterbus_stop' && !t.ruined) {
        waterbusStops.push({ x, z });
      } else if ((t.structure === 'parking_plaza' || t.structure === 'parking_lot') && !t.ruined) {
        parkingLots.push({ x, z, level: lvl, isPlaza: t.structure === 'parking_plaza' });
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
      } else if (t.structure === 'parking_lot' || t.structure === 'parking_plaza') {
        parkingRoadNodes.push(adjRoad);
      }
    }
  }

  const resRoadNodes = Array.from(originMap.values());
  const allDestRoadNodes = [...workRoadNodes, ...parkingRoadNodes];
  const routes: CarRoute[] = [];
  let nextRouteId = 1;
  const maxBusLevel = busDepots.reduce((m, d) => Math.max(m, d.level), 0);

  if (allDestRoadNodes.length > 0 && resRoadNodes.length > 0) {
    bfsGoalCounter++;
    if (bfsGoalCounter > 1_000_000_000) {
      bfsGoalStamp.fill(0);
      bfsGoalCounter = 1;
    }
    const goalMark = bfsGoalCounter;
    for (const g of allDestRoadNodes) {
      bfsGoalStamp[g.z * GRID_SIZE + g.x] = goalMark;
    }

    const MAX_ORIGINS = 48;
    const sampleStep = resRoadNodes.length > MAX_ORIGINS ? resRoadNodes.length / MAX_ORIGINS : 1;
    const count = Math.min(MAX_ORIGINS, resRoadNodes.length);

    for (let s = 0; s < count; s++) {
      const originIdx = Math.min(resRoadNodes.length - 1, Math.floor(s * sampleStep));
      const origin = resRoadNodes[originIdx];
      let outPath: RoadGraphNode[] | null = null;
      if (parkingRoadNodes.length > 0 && (s % 4 === 3 || workRoadNodes.length === 0)) {
        const pk = parkingRoadNodes[s % parkingRoadNodes.length];
        if (pk.x !== origin.road.x || pk.z !== origin.road.z) {
          outPath = findExactRoadPath(grid, origin.road, pk);
        }
      }
      if (!outPath) {
        outPath = findShortestRoadPath(grid, origin.road, goalMark);
      }
      if (outPath && outPath.length >= 2) {
        const loadBoost = Math.round((16 + origin.weight * 14) * sampleStep);
        for (const step of outPath) {
          const stTile = grid[step.z][step.x];
          if (step.elevation === 0) {
            stTile.trafficLoad = Math.min(260, stTile.trafficLoad + loadBoost);
          } else if (stTile.elevatedRoad) {
            stTile.elevatedRoad.trafficLoad = Math.min(260, stTile.elevatedRoad.trafficLoad + loadBoost);
          }
        }
        if (routes.length < 36) {
          const destNode = outPath[outPath.length - 1];
          const retPathRaw = findExactRoadPath(grid, { x: destNode.x, z: destNode.z }, origin.road);
          const retPath =
            retPathRaw && retPathRaw.length >= 2
              ? retPathRaw.slice(1)
              : outPath.slice(0, -1).reverse();
          const roundTripPath = [...outPath, ...retPath];
          const busMod = maxBusLevel >= 3 ? 2 : maxBusLevel === 2 ? 3 : 4;
          const isBus = (busDepots.length > 0 || state.ordinances?.freeTransit) && s % busMod === (busMod === 2 ? 0 : 1);
          routes.push({
            id: nextRouteId++,
            routeKey: `${origin.road.x},${origin.road.z}->${destNode.x},${destNode.z}`,
            turnaroundIdx: outPath.length - 1,
            path: roundTripPath,
            colorIndex: isBus ? 6 : s % 6,
            speed: isBus ? 2.9 : 3.2 + (s % 3) * 0.55,
          });
        }
      }
    }
  }

  const freeTransitMult = state.ordinances?.freeTransit ? getOrdinanceEffectMultiplier(state, 'freeTransit') : 0;
  const transitMult = state.ordinances?.freeTransit ? 1 - 0.15 * freeTransitMult : 1;
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      let roadTransitFactor = 1;
      for (const d of busDepots) {
        if (Math.hypot(d.x - x, d.z - z) <= 7.5 + (d.level - 1) * 1.5) {
          roadTransitFactor = Math.min(roadTransitFactor, d.level === 3 ? 0.4 : d.level === 2 ? 0.52 : 0.65);
        }
      }
      for (const ts of trainStations) {
        if (Math.hypot(ts.x - x, ts.z - z) <= 9 + (ts.level - 1) * 2) {
          roadTransitFactor = Math.min(roadTransitFactor, ts.level === 3 ? 0.32 : ts.level === 2 ? 0.42 : 0.55);
        }
      }
      for (const ss of subwayStations) {
        const rad = ss.isInterchange ? 4 : 3;
        if (Math.hypot(ss.x - x, ss.z - z) <= rad + (ss.level - 1)) {
          roadTransitFactor = Math.min(roadTransitFactor, ss.isInterchange ? 0.34 : 0.44);
        }
      }
      for (const wb of waterbusStops) {
        if (Math.hypot(wb.x - x, wb.z - z) <= 3.5) {
          roadTransitFactor = Math.min(roadTransitFactor, 0.72);
        }
      }
      for (const pk of parkingLots) {
        const rad = pk.isPlaza ? 4 + (pk.level - 1) : 3.5 + (pk.level - 1);
        if (Math.hypot(pk.x - x, pk.z - z) <= rad) {
          const factor = pk.isPlaza
            ? pk.level === 3 ? 0.55 : pk.level === 2 ? 0.64 : 0.75
            : pk.level === 3 ? 0.65 : pk.level === 2 ? 0.74 : 0.82;
          roadTransitFactor = Math.min(roadTransitFactor, factor);
        }
      }
      const roadMult = roadTransitFactor * transitMult;
      if (t.structure === 'road') {
        t.trafficLoad = Math.min(100, Math.round(t.trafficLoad * roadMult));
        t.congested = t.trafficLoad >= 70;
      }
      if (t.elevatedRoad) {
        t.elevatedRoad.trafficLoad = Math.min(100, Math.round(t.elevatedRoad.trafficLoad * roadMult));
        t.elevatedRoad.congested = t.elevatedRoad.trafficLoad >= 70;
      }
    }
  }

  state.activeCarRoutes = routes;

  // Build active commuter train routes along connected rail_track / train_station corridors
  const trainRoutes: TrainRoute[] = [];
  let nextTrainId = 1;
  const maxTrainLvl = trainStations.reduce((m, s) => Math.max(m, s.level), 1);

  if (trainStations.length >= 2) {
    for (let i = 0; i < trainStations.length && trainRoutes.length < 6; i++) {
      for (let j = i + 1; j < trainStations.length && trainRoutes.length < 6; j++) {
        const path = findShortestRailPath(grid, trainStations[i], trainStations[j]);
        if (path && path.length >= 3) {
          const shuttle = [...path, ...path.slice(0, -1).reverse()];
          trainRoutes.push({
            id: nextTrainId++,
            path: shuttle,
            carCount: maxTrainLvl >= 3 ? 4 : maxTrainLvl === 2 ? 3 : 2,
            colorIndex: (nextTrainId - 1) % 3,
            speed: 3.8 + maxTrainLvl * 0.4,
          });
        }
      }
    }
  } else if (trainStations.length === 1) {
    const origin = trainStations[0];
    const visited = new Uint8Array(GRID_SIZE * GRID_SIZE);
    const parent = new Int32Array(GRID_SIZE * GRID_SIZE).fill(-1);
    const q: number[] = [origin.z * GRID_SIZE + origin.x];
    visited[q[0]] = 1;
    let farthest = q[0];
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      farthest = cur;
      const cz = Math.floor(cur / GRID_SIZE);
      const cx = cur - cz * GRID_SIZE;
      for (let d = 0; d < 4; d++) {
        const nx = cx + DIRS[d].x;
        const nz = cz + DIRS[d].z;
        if (!inBounds(nx, nz) || !isRailTile(grid[nz][nx])) continue;
        const idx = nz * GRID_SIZE + nx;
        if (!visited[idx]) {
          visited[idx] = 1;
          parent[idx] = cur;
          q.push(idx);
        }
      }
    }
    if (farthest !== origin.z * GRID_SIZE + origin.x) {
      const path: GridCoord[] = [];
      let c = farthest;
      while (c !== -1) {
        const z = Math.floor(c / GRID_SIZE);
        const x = c - z * GRID_SIZE;
        path.push({ x, z });
        c = parent[c];
      }
      path.reverse();
      if (path.length >= 4) {
        const shuttle = [...path, ...path.slice(0, -1).reverse()];
        trainRoutes.push({
          id: nextTrainId++,
          path: shuttle,
          carCount: maxTrainLvl >= 2 ? 3 : 2,
          colorIndex: 0,
          speed: 3.6,
        });
      }
    }
  }

  state.activeTrainRoutes = trainRoutes;
}

export function stepSimulationDay(
  state: CityState,
): {
  topologyChanged: boolean;
  milestoneReached?: { title: string; reward: number };
  eventTriggered?: CityEventInfo;
  electionResult?: { day: number; won: boolean; approval: number };
  weddingTriggered?: boolean;
  fireworksTriggered?: boolean;
  challengeCompleted?: ChallengeResult;
} {
  applyDefault12FieldsToCity(state, state.bestPopulation ?? 0);
  let topologyChanged = false;
  state.day += 1;
  state.hour = (state.hour + 6) % 24;

  if (state.activeEvent) {
    if (state.activeEvent.daysRemaining > 1) {
      state.activeEvent = { ...state.activeEvent, daysRemaining: state.activeEvent.daysRemaining - 1 };
    } else {
      state.activeEvent = null;
    }
  }

  let eventTriggered: CityEventInfo | undefined;
  if (state.day >= 4 && (state.day - 4) % 6 === 0) {
    const cycleIdx = Math.floor((state.day - 4) / 6) % PERIODIC_EVENT_SCHEDULE.length;
    const tpl = PERIODIC_EVENT_SCHEDULE[cycleIdx];
    if (!Array.isArray(state.unlockedSpecialTools)) state.unlockedSpecialTools = [];
    const newlyUnlocked = !state.unlockedSpecialTools.includes(tpl.unlockedTool);
    if (newlyUnlocked) {
      state.unlockedSpecialTools.push(tpl.unlockedTool);
    }
    state.funds += tpl.bonusFunds;
    eventTriggered = {
      id: `${tpl.id}_day${state.day}`,
      title: tpl.title,
      subtitle: newlyUnlocked
        ? tpl.subtitle
        : `好評につき再開催！特別補助金 +$${tpl.bonusFunds.toLocaleString()} を獲得しました`,
      bonusFunds: tpl.bonusFunds,
      unlockedTool: tpl.unlockedTool,
      unlockedLabel: newlyUnlocked ? tpl.unlockedLabel : null,
      daysRemaining: 3,
    };
    state.activeEvent = eventTriggered;
  }

  const { grid, rci } = state;
  const sisterPopMult = getSisterCityPopGrowthMult(state);

  const schoolPositions: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const universityPositions: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  const libraryPositions: Array<{ x: number; z: number; lvl: 1 | 2 | 3 }> = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = grid[z][x];
      if (!t.ruined && t.hasPower && t.hasWater) {
        const lvl = Math.max(1, Math.min(3, t.level || 1)) as 1 | 2 | 3;
        if (t.structure === 'school') schoolPositions.push({ x, z, lvl });
        else if (t.structure === 'university') universityPositions.push({ x, z, lvl });
        else if (t.structure === 'library') libraryPositions.push({ x, z, lvl });
      }
    }
  }

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];

      if (tile.zone && tile.structure === 'none' && tile.hasRoadAccess) {
        const demand = rci[tile.zone];
        if (demand > -15 && state.metrics.happiness >= 28) {
          const baseBuild =
            demand > 0 ? Math.min(55, 22 + demand * 0.45) : Math.max(14, 20 + demand * 0.4);
          tile.upgradeProgress += baseBuild * (tile.zone === 'residential' ? sisterPopMult : 1);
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

      if (!tile.hasPower || !tile.hasWater || !tile.hasWasteService || tile.happiness < 30) {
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
        if (tile.hasWasteService && tile.landValue >= requiredLandValue && tile.happiness >= requiredHappiness) {
          let eduBoost = 1;
          for (const s of schoolPositions) {
            if (Math.hypot(s.x - x, s.z - z) <= 5.5 + (s.lvl - 1)) {
              eduBoost = Math.max(eduBoost, s.lvl === 3 ? 1.6 : s.lvl === 2 ? 1.4 : 1.25);
            }
          }
          for (const u of universityPositions) {
            if (Math.hypot(u.x - x, u.z - z) <= 7.5 + (u.lvl - 1) * 1.5) {
              eduBoost = Math.max(eduBoost, u.lvl === 3 ? 2.35 : u.lvl === 2 ? 2.1 : 1.75);
            }
          }
          for (const lb of libraryPositions) {
            if (Math.hypot(lb.x - x, lb.z - z) <= 5 + (lb.lvl - 1) * 1.2) {
              eduBoost = Math.max(eduBoost, lb.lvl === 3 ? 1.5 : lb.lvl === 2 ? 1.35 : 1.2);
            }
          }
          const growthRate =
            (18 + (tile.landValue - requiredLandValue) * 0.6 + (tile.happiness - requiredHappiness) * 0.5) *
            eduBoost *
            (tile.structure === 'residential' ? sisterPopMult : 1);
          tile.upgradeProgress += Math.max(12, Math.min(75, growthRate));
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

  const phase12 = stepDailyPhase12(state);
  if (phase12.electionResult) {
    topologyChanged = true;
    recomputeCityNetworksAndMetrics(state);
  }

  if (topologyChanged) {
    state.revision += 1;
  }

  return {
    topologyChanged,
    milestoneReached,
    eventTriggered,
    electionResult: phase12.electionResult,
    weddingTriggered: phase12.weddingTriggered,
    fireworksTriggered: phase12.fireworksTriggered,
    challengeCompleted: phase12.challengeCompleted,
  };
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
  if (
    tile.structure === 'bus_depot' ||
    tile.structure === 'train_station' ||
    tile.structure === 'parking_lot' ||
    tile.structure === 'parking_plaza'
  ) {
    updateTrafficAndRoutes(state);
  }
  return { upgraded: true, cost: info.cost, newLevel: nextLevel };
}

export interface BulkUpgradeGroup {
  structure: StructureType;
  name: string;
  count: number;
  totalCost: number;
}

export interface BulkUpgradePreview {
  count: number;
  totalCost: number;
  groups: BulkUpgradeGroup[];
}

export function previewBulkUpgrade(state: CityState, targetStructure?: StructureType): BulkUpgradePreview {
  const groupMap = new Map<StructureType, BulkUpgradeGroup>();
  let totalCount = 0;
  let totalCost = 0;

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = state.grid[z][x];
      if (tile.ruined || !isUpgradeableFacility(tile.structure)) continue;
      if (targetStructure && tile.structure !== targetStructure) continue;
      if (tile.level >= 3) continue;
      const info = getFacilityUpgradeInfo(tile.structure, tile.level);
      if (!info) continue;

      totalCount += 1;
      totalCost += info.cost;
      const existing = groupMap.get(tile.structure);
      if (existing) {
        existing.count += 1;
        existing.totalCost += info.cost;
      } else {
        const spec = TOOL_SPECS[tile.structure as ToolId];
        groupMap.set(tile.structure, {
          structure: tile.structure,
          name: spec ? spec.name : tile.structure,
          count: 1,
          totalCost: info.cost,
        });
      }
    }
  }

  return {
    count: totalCount,
    totalCost,
    groups: Array.from(groupMap.values()).sort((a, b) => b.totalCost - a.totalCost),
  };
}

export function upgradeFacilitiesBatch(
  state: CityState,
  targetStructure?: StructureType,
): { upgradedCount: number; totalCost: number; reason?: string } {
  const preview = previewBulkUpgrade(state, targetStructure);
  if (preview.count === 0) {
    return {
      upgradedCount: 0,
      totalCost: 0,
      reason: targetStructure ? 'この施設はすべて最大レベル (Lv.3) です' : 'アップグレード可能な施設がありません',
    };
  }
  if (state.funds < preview.totalCost) {
    return {
      upgradedCount: 0,
      totalCost: preview.totalCost,
      reason: `一括アップグレード資金が不足しています（必要: $${preview.totalCost.toLocaleString()}）`,
    };
  }

  let upgradedCount = 0;
  let transitTouched = false;

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = state.grid[z][x];
      if (tile.ruined || !isUpgradeableFacility(tile.structure)) continue;
      if (targetStructure && tile.structure !== targetStructure) continue;
      if (tile.level >= 3) continue;
      const info = getFacilityUpgradeInfo(tile.structure, tile.level);
      if (!info) continue;

      tile.level = Math.min(3, Math.max(2, (tile.level || 1) + 1)) as 2 | 3;
      upgradedCount += 1;
      if (
        tile.structure === 'bus_depot' ||
        tile.structure === 'train_station' ||
        tile.structure === 'parking_lot' ||
        tile.structure === 'parking_plaza'
      ) {
        transitTouched = true;
      }
    }
  }

  state.funds -= preview.totalCost;
  state.revision += 1;
  recomputeCityNetworksAndMetrics(state);
  if (transitTouched) {
    updateTrafficAndRoutes(state);
  }
  return { upgradedCount, totalCost: preview.totalCost };
}

export function setCityTaxRate(state: CityState, sector: ZoneType, rate: number): void {
  if (!state.taxRates) state.taxRates = { ...DEFAULT_TAX_RATES };
  state.taxRates[sector] = Math.max(5, Math.min(18, Math.round(rate)));
  recomputeCityNetworksAndMetrics(state);
}

export function toggleCityOrdinance(
  state: CityState,
  key: OrdinanceKey,
): { ok: boolean; reason?: string } {
  applyDefault12FieldsToCity(state, state.bestPopulation ?? 0);
  const nextVal = !state.ordinances[key];
  if (nextVal && state.ordinanceRepealedDay?.[key] === state.day) {
    return {
      ok: false,
      reason: '同日中に撤回した条例は、同じ日には再制定できません（翌日以降に再制定できます）',
    };
  }
  state.ordinances[key] = nextVal;
  if (key === 'freeTransit') {
    updateTrafficAndRoutes(state);
  }
  recomputeCityNetworksAndMetrics(state);
  return { ok: true };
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
  if (
    tile.structure === 'none' &&
    !tile.zone &&
    !tile.elevatedRoad &&
    !tile.hasWaterPipe &&
    !tile.hasPowerCable &&
    !tile.hasRail &&
    !tile.hasCanal &&
    !tile.hasSubwayTunnel
  ) {
    return null;
  }

  const nameMap: Record<StructureType, string> = {
    none: tile.hasCanal
      ? '運河水路'
      : tile.hasSubwayTunnel
        ? '地下鉄トンネル'
        : tile.hasRail
          ? '鉄道線路'
          : tile.zone === 'residential'
            ? '住宅予定地'
            : tile.zone === 'commercial'
              ? '商業予定地'
              : tile.zone === 'industrial'
                ? '工業予定地'
                : '地下インフラ配線',
    road: tile.hasCanal
      ? '運河渡河橋（道路）'
      : tile.hasRail
        ? '踏切（道路・鉄道交差）'
        : '一般道路',
    residential: tile.merged ? '2×1 合体高層マンション' : tile.level === 1 ? '一軒家' : tile.level === 2 ? '中規模アパート' : '高層マンション',
    commercial: tile.merged ? '2×1 合体商業メガビル' : tile.level === 1 ? '路面店舗' : tile.level === 2 ? '商業オフィスビル' : 'ショッピングタワー',
    industrial: tile.merged ? '2×1 合体ハイテク工業団地' : tile.level === 1 ? '町工場' : tile.level === 2 ? '物流倉庫群' : '大型製造工場',
    wind_turbine: tile.level === 3 ? '超大型風力タワー' : tile.level === 2 ? '大型風力タービン' : '風力タービン',
    solar_plant: tile.level === 3 ? '次世代ソーラー発電拠点' : tile.level === 2 ? '高出力太陽光発電所' : '太陽光発電所',
    geothermal_plant: tile.level === 3 ? '大型バイナリー地熱基地' : tile.level === 2 ? '増強地熱発電所' : '地熱発電所',
    coal_plant: tile.level === 3 ? '脱硫型大型石炭発電所' : tile.level === 2 ? '増強石炭発電所' : '石炭発電所',
    water_tower: tile.level === 3 ? '大型ドーム貯水塔' : tile.level === 2 ? '高圧給水塔' : '給水塔',
    sewage_plant: tile.level === 3 ? '高度UV下水処理場' : tile.level === 2 ? '拡充下水処理場' : '下水処理場',
    garbage_dump: tile.level === 3 ? '先端サーマルごみ処理場' : tile.level === 2 ? '高効率ごみ処理場' : 'ごみ処理場',
    recycling_center: tile.merged ? '2×1 総合資源循環パーク' : tile.level === 3 ? '総合資源循環センター' : tile.level === 2 ? '広域リサイクル工場' : 'リサイクル工場',
    park_small: tile.merged ? '2×1 合体グリーン公園' : tile.level === 3 ? '記念都市公園' : tile.level === 2 ? '整備された公園' : '小さな公園',
    fountain_plaza: tile.level === 3 ? 'グランド噴水広場' : tile.level === 2 ? '光の噴水広場' : '噴水広場',
    botanical_garden: tile.level === 3 ? '大植物園バイオドーム' : tile.level === 2 ? '温室植物園' : '植物園ドーム',
    stadium: tile.level === 3 ? '国際メガスタジアム' : tile.level === 2 ? '市営ドーム球場' : 'スタジアム',
    ferris_wheel: tile.level === 3 ? 'グランド観覧車パーク' : tile.level === 2 ? 'イルミ観覧車パーク' : '大観覧車パーク',
    merry_go_round: tile.level === 3 ? 'ファンタジー大回転木馬' : tile.level === 2 ? '光の回転木馬パーク' : '回転木馬パーク',
    clock_tower: tile.level === 3 ? 'グランド時計台プラザ' : tile.level === 2 ? '観光記念時計塔' : '記念時計塔',
    sky_tower: tile.level === 3 ? 'スーパー・スカイタワー' : tile.level === 2 ? 'デラックス展望タワー' : 'スカイ展望タワー',
    opera_house: tile.level === 3 ? '国立グランドオペラ座' : tile.level === 2 ? '中央オペラ劇場' : '市民オペラハウス',
    dome_pavilion: tile.level === 3 ? 'グラン・クリスタル殿堂' : tile.level === 2 ? '光の大パビリオン' : 'クリスタルパビリオン',
    school: tile.merged ? '2×1 総合学園キャンパス' : tile.level === 3 ? '市立総合学園' : tile.level === 2 ? '市立中学校・高校' : '市立学校',
    university: tile.level === 3 ? '総合研究大学キャンパス' : tile.level === 2 ? '拡充市立大学' : '市立大学',
    library: tile.merged ? '2×1 学術メディア図書館' : tile.level === 3 ? '国立級中央図書館' : tile.level === 2 ? '総合図書館' : '中央図書館',
    hospital: tile.merged ? '2×1 大型総合病院キャンパス' : tile.level === 3 ? '救命救急医療センター' : tile.level === 2 ? '地域中核病院' : '総合病院',
    police_station: tile.merged ? '2×1 広域公安本部' : tile.level === 3 ? '中央警察本部' : tile.level === 2 ? '管区警察署' : '警察署',
    fire_station: tile.merged ? '2×1 都市防災センター' : tile.level === 3 ? '高度防災消防本部' : tile.level === 2 ? '拡充消防署' : '消防署',
    city_hall: tile.level === 3 ? '新都庁・市庁舎' : tile.level === 2 ? '総合市役所' : '市役所',
    campaign_stage: '選挙の演説設営',
    bus_depot: tile.level === 3 ? '市営バスターミナル' : tile.level === 2 ? '中央バス営業所' : 'バス営業所',
    train_station: tile.level === 3 ? '中央総合鉄道ターミナル' : tile.level === 2 ? '快速停車駅' : '鉄道駅',
    parking_lot: tile.merged ? '2×1 大型平置パーキング' : tile.level === 3 ? 'ソーラー屋根付EV駐車場' : tile.level === 2 ? '拡張コインパーキング' : '平面駐車場',
    parking_plaza: tile.merged ? '2×1 メガ立体駐車場' : tile.level === 3 ? 'スマート大型立体駐車場' : tile.level === 2 ? '増設立体駐車場' : '立体駐車場',
    promenade: '水辺のプロムナード',
    lighthouse: tile.level === 3 ? '国際大灯台' : tile.level === 2 ? '観光展望灯台' : '海辺の灯台',
    waterbus_stop: tile.level === 3 ? '大型水上バスターミナル' : tile.level === 2 ? '水上バス観光乗り場' : '水上バス乗り場',
    subway_station: tile.level === 3 ? '大深度地下鉄ターミナル' : tile.level === 2 ? '急行地下鉄駅' : '地下鉄駅',
    interchange_station: tile.level === 3 ? '超総合乗り換えハブ駅' : tile.level === 2 ? '地下鉄・鉄道結節駅' : '鉄道乗換駅',
    airport: tile.level === 3 ? '国際ハブ空港' : tile.level === 2 ? '中核地方空港' : '空港',
    heliport: tile.level === 3 ? 'VIPヘリポート' : tile.level === 2 ? '都市ヘリターミナル' : 'ヘリポート',
    cruise_pier: tile.level === 3 ? '国際クルーズターミナル' : tile.level === 2 ? '大型客船桟橋' : 'クルーズ桟橋',
    fishing_harbor: tile.level === 3 ? '遠洋総合漁港' : tile.level === 2 ? '中核漁港市場' : '漁港',
    food_stall_street: tile.merged ? '2×1 大屋台横丁' : '屋台通り',
    gallery_street: tile.merged ? '2×1 芸術プロムナード' : 'ギャラリー通り',
    sightseeing_bus_stop: '観光バス停',
    wedding_venue: '港の式場',
    flower_garden: '季節の花畑',
  };

  const categoryMap: Record<StructureType, string> = {
    none: tile.hasCanal ? '運河・水運' : tile.hasSubwayTunnel ? '地下鉄網' : tile.hasRail ? '鉄道インフラ' : tile.zone ? '未開発区画' : '地下インフラ',
    road: tile.hasCanal ? '運河渡河橋' : '交通インフラ',
    residential: '住宅区画',
    commercial: '商業区画',
    industrial: '工業区画',
    wind_turbine: '電力施設',
    solar_plant: '電力施設',
    geothermal_plant: '地熱・水道複合施設',
    coal_plant: '電力施設',
    water_tower: '水道施設',
    sewage_plant: '下水・水質施設',
    garbage_dump: '衛生・ごみ処理施設',
    recycling_center: '環境・衛生施設',
    park_small: '公園・観光',
    fountain_plaza: '公園・観光',
    botanical_garden: '公園・観光',
    stadium: '公園・観光',
    ferris_wheel: '公園・遊園地',
    merry_go_round: 'イベント特別建物',
    clock_tower: '公園・観光',
    sky_tower: 'イベント特別建物',
    opera_house: 'イベント特別建物',
    dome_pavilion: 'イベント特別建物',
    school: '教育・公共サービス',
    university: '教育・公共サービス',
    library: '教育・公共サービス',
    hospital: '医療・公共サービス',
    police_station: '公共サービス',
    fire_station: '公共サービス',
    city_hall: '行政・公共サービス',
    campaign_stage: '選挙・行政施設',
    bus_depot: '公共交通インフラ',
    train_station: '鉄道交通インフラ',
    parking_lot: '交通インフラ',
    parking_plaza: '交通インフラ',
    promenade: '運河・水辺景観',
    lighthouse: '運河・航路施設',
    waterbus_stop: '運河・水上交通',
    subway_station: '地下鉄インフラ',
    interchange_station: '地下鉄・鉄道ハブ',
    airport: '空の玄関・空港',
    heliport: '空の観光・ヘリ',
    cruise_pier: '港湾・クルーズ',
    fishing_harbor: '港湾・水産業',
    food_stall_street: '観光・賑わい',
    gallery_street: '観光・文化',
    sightseeing_bus_stop: '観光交通',
    wedding_venue: '港の式場・イベント',
    flower_garden: '自然・景観',
  };

  let taxContribution = 0;
  let upkeepCost = 0;
  if (tile.structure === 'residential' && !tile.ruined) {
    const megaMult = tile.merged && tile.merged.spanX === 2 ? (tile.merged.spanZ === 2 ? 1.55 : 1.35) : 1;
    taxContribution = Math.round((tile.level === 1 ? 14 : tile.level === 2 ? 42 : 95) * megaMult);
  } else if (tile.structure === 'commercial' && !tile.ruined) {
    const megaMult = tile.merged && tile.merged.spanX === 2 ? (tile.merged.spanZ === 2 ? 1.55 : 1.35) : 1;
    taxContribution = Math.round((tile.level === 1 ? 18 : tile.level === 2 ? 52 : 118) * megaMult);
  } else if (tile.structure === 'industrial' && !tile.ruined) {
    const megaMult = tile.merged && tile.merged.spanX === 2 ? (tile.merged.spanZ === 2 ? 1.55 : 1.35) : 1;
    taxContribution = Math.round((tile.level === 1 ? 20 : tile.level === 2 ? 56 : 120) * megaMult);
  } else if (tile.structure !== 'none') {
    const spec = TOOL_SPECS[tile.structure as ToolId];
    const lvl = Math.max(1, Math.min(3, tile.level || 1)) as 1 | 2 | 3;
    upkeepCost = spec ? Math.round(spec.upkeep * FACILITY_UPKEEP_MULT[lvl]) : 0;
    if (tile.hasPower && tile.hasWater && !tile.ruined) {
      if (tile.structure === 'stadium') taxContribution = lvl === 3 ? 95 : lvl === 2 ? 65 : 40;
      else if (tile.structure === 'ferris_wheel') taxContribution = lvl === 3 ? 56 : lvl === 2 ? 38 : 24;
      else if (tile.structure === 'merry_go_round') taxContribution = lvl === 3 ? 62 : lvl === 2 ? 42 : 26;
      else if (tile.structure === 'sky_tower') taxContribution = lvl === 3 ? 115 : lvl === 2 ? 80 : 55;
      else if (tile.structure === 'opera_house') taxContribution = lvl === 3 ? 96 : lvl === 2 ? 68 : 48;
      else if (tile.structure === 'dome_pavilion') taxContribution = lvl === 3 ? 85 : lvl === 2 ? 60 : 42;
      else if (tile.structure === 'airport') taxContribution = 140 + lvl * 55;
      else if (tile.structure === 'heliport') taxContribution = 65 + lvl * 25;
      else if (tile.structure === 'cruise_pier') taxContribution = 135 * lvl;
      else if (tile.structure === 'fishing_harbor') taxContribution = 65 + lvl * 24;
      else if (tile.structure === 'food_stall_street') taxContribution = 45 * lvl;
      else if (tile.structure === 'gallery_street') taxContribution = 58 * lvl;
      else if (tile.structure === 'sightseeing_bus_stop') taxContribution = 36;
      else if (tile.structure === 'wedding_venue') taxContribution = 80;
      else if (tile.structure === 'lighthouse') taxContribution = 30;
    }
  }
  if (tile.elevatedRoad) {
    upkeepCost += getRoadUpkeepForElevation(tile.elevatedRoad.elevation);
  }
  if (tile.hasRail && tile.structure !== 'train_station') {
    upkeepCost += TOOL_SPECS.rail_track.upkeep;
  }
  if (tile.hasCanal) upkeepCost += CANAL_UPKEEP;
  if (tile.hasSubwayTunnel) upkeepCost += Math.max(1, Math.round(SUBWAY_UPKEEP * 10));
  if (tile.isBridgeLightUp) upkeepCost += 6;

  const requiresPower = getBuildingPowerUse(tile) > 0;
  const requiresWater = getBuildingWaterUse(tile) > 0;
  const requiresWaste =
    tile.structure === 'residential' || tile.structure === 'commercial' || tile.structure === 'industrial';
  const dissatisfaction = Math.max(0, Math.min(100, 100 - tile.happiness));

  let environmentVerdict = '良好な都市環境';
  if (tile.ruined) {
    environmentVerdict = 'インフラ停止・ごみ滞留または強い不満により廃墟化しました';
  } else if (requiresPower && !tile.hasPower && requiresWater && !tile.hasWater) {
    environmentVerdict = '電力と水道が不足しています（道路下の水道管・電線を確認してください）';
  } else if (requiresPower && !tile.hasPower) {
    environmentVerdict = '電力供給が不足しています';
  } else if (requiresWater && !tile.hasWater) {
    environmentVerdict = '水道供給が不足しています';
  } else if (requiresWaste && !tile.hasWasteService) {
    environmentVerdict = 'ごみ処理能力が不足して悪臭が発生中（ごみ処理場を増設・LvUPしてください）';
  } else if (requiresWaste && dissatisfaction >= 65) {
    environmentVerdict = '住民不満が限界です（税率引下げ・公園/病院/警察署の充実が必要です）';
  } else if (tile.isBridgeLightUp) {
    environmentVerdict = '橋のライトアップ設備が稼働し、夜景観光の魅力を高めています';
  } else if (tile.structure === 'road' && tile.hasCanal) {
    environmentVerdict = '運河を跨ぐ道路小橋として水運と自動車交通を両立しています';
  } else if (tile.structure === 'road' && tile.hasRail) {
    environmentVerdict = '一般道路と鉄道線路が踏切で交差しています';
  } else if (tile.hasRail && isWaterTile(tile)) {
    environmentVerdict = '河川を横断する鉄道トラス鉄橋です';
  } else if (tile.structure === 'road' && (!tile.hasWaterPipe || !tile.hasPowerCable)) {
    environmentVerdict = '道路に水道管・送電線が未埋設です（「電気・水道」タブで埋設できます）';
  } else if (tile.pollution >= 35) {
    environmentVerdict = '工場・発電所の騒音と汚染が周辺に影響しています';
  } else if (tile.congested || tile.elevatedRoad?.congested) {
    environmentVerdict = '交通渋滞が発生しています（バス・鉄道・地下鉄・水上バスが有効です）';
  } else if (tile.elevatedRoad && tile.structure === 'road') {
    environmentVerdict = '地上道路と高架橋が立体交差で分離されています';
  } else if (tile.elevatedRoad && isWaterTile(tile)) {
    environmentVerdict = '河川を跨ぐ高架橋梁として機能しています';
  } else if (tile.merged) {
    environmentVerdict = `${tile.merged.spanX}×${tile.merged.spanZ}横合体により大型機能・高収益を発揮しています`;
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
    } else if (tile.structure === 'geothermal_plant') {
      const pow = Math.round(spec.powerOutput * FACILITY_OUTPUT_MULT[lvl]);
      const wat = Math.round(spec.waterOutput * FACILITY_OUTPUT_MULT[lvl]);
      performanceText = `地熱発電 +${pow} MW · 給水 +${wat} kL`;
    } else if (tile.structure === 'sewage_plant') {
      const wat = Math.round(spec.waterOutput * FACILITY_OUTPUT_MULT[lvl]);
      performanceText = `再生水供給 +${wat} kL · 水質浄化`;
    } else if (tile.structure === 'recycling_center') {
      const cap = lvl === 1 ? 120 : lvl === 2 ? 260 : 480;
      performanceText = `資源処理 ${cap}t · 周辺環境浄化`;
    } else if (tile.structure === 'bus_depot') {
      const red = lvl === 3 ? 60 : lvl === 2 ? 48 : 35;
      performanceText = `周辺渋滞を ${red}% 緩和`;
    } else if (tile.structure === 'train_station') {
      const red = lvl === 3 ? 68 : lvl === 2 ? 58 : 45;
      performanceText = `広域渋滞 ${red}% 緩和 · 鉄道発着`;
    } else if (tile.structure === 'subway_station') {
      performanceText = `半径${3 + lvl - 1}渋滞緩和 · 地下4路線対応`;
    } else if (tile.structure === 'interchange_station') {
      performanceText = `半径${4 + lvl - 1}渋滞緩和 · 地上鉄道＆地下鉄連絡`;
    } else if (tile.structure === 'waterbus_stop') {
      const q = state.waterbusStopsQueue?.[`${x},${z}`] ?? 0;
      performanceText = `水上バス発着所 · 乗客待機 ${q}名 / 定員12名`;
    } else if (tile.structure === 'lighthouse') {
      performanceText = `夜間半径${LIGHTHOUSE_RADIUS}の幸福度+${LIGHTHOUSE_NIGHT_HAPPINESS_BOOST}% · 観光+$30/日`;
    } else if (tile.structure === 'promenade') {
      performanceText = `水辺歩行者専用遊歩道 · 周囲地価 +${spec.landValueBoost}`;
    } else if (tile.structure === 'airport') {
      performanceText = `航空運賃 +$${140 + lvl * 55}/日 · 都市規模ボーナス`;
    } else if (tile.structure === 'heliport') {
      performanceText = `ヘリ運賃 +$${65 + lvl * 25}/日 · 夜の観覧飛行便発着場`;
    } else if (tile.structure === 'cruise_pier') {
      performanceText = `クルーズ観光 +$${135 * lvl}/日 · 港の式場を解放`;
    } else if (tile.structure === 'fishing_harbor') {
      performanceText = `漁獲収入 +$${65 + lvl * 24}/日（夜間 +35%増）`;
    } else if (tile.structure === 'wedding_venue') {
      performanceText = `6日毎に船上挙式を開催 · 周辺幸福+18%＆絵葉書獲得`;
    } else if (tile.structure === 'campaign_stage') {
      performanceText = `次回選挙の支持率 +12% ブースト（最大+24%）`;
    } else if (tile.structure === 'parking_lot') {
      const red = lvl === 3 ? 35 : lvl === 2 ? 26 : 18;
      performanceText = `周辺渋滞を ${red}% 緩和 · 駐車エリア`;
    } else if (tile.structure === 'parking_plaza') {
      const red = lvl === 3 ? 45 : lvl === 2 ? 36 : 25;
      performanceText = `周辺渋滞を ${red}% 緩和 · 立体収容`;
    } else if (tile.structure === 'stadium') {
      const rev = lvl === 3 ? 95 : lvl === 2 ? 65 : 40;
      performanceText = `興行収入 +$${rev}/日 · 周辺魅力大幅UP`;
    } else if (tile.structure === 'ferris_wheel') {
      const rev = lvl === 3 ? 56 : lvl === 2 ? 38 : 24;
      performanceText = `観光収入 +$${rev}/日 · 不満緩和`;
    } else if (tile.structure === 'merry_go_round') {
      const rev = lvl === 3 ? 62 : lvl === 2 ? 42 : 26;
      performanceText = `遊園地収入 +$${rev}/日 · 幸福度大幅UP`;
    } else if (tile.structure === 'sky_tower') {
      const rev = lvl === 3 ? 115 : lvl === 2 ? 80 : 55;
      performanceText = `展望収入 +$${rev}/日 · 周囲地価 +52`;
    } else if (tile.structure === 'opera_house') {
      const rev = lvl === 3 ? 96 : lvl === 2 ? 68 : 48;
      performanceText = `公演収入 +$${rev}/日 · 広域文化向上`;
    } else if (tile.structure === 'dome_pavilion') {
      const rev = lvl === 3 ? 85 : lvl === 2 ? 60 : 42;
      performanceText = `博覧収入 +$${rev}/日 · 環境浄化`;
    } else if (tile.structure === 'hospital') {
      const area = tile.merged ? tile.merged.spanX * tile.merged.spanZ : 1;
      const baseB = lvl === 3 ? 22 : lvl === 2 ? 15 : 10;
      const mergeB = area >= 2 ? 5 : 0;
      performanceText = area > 1 ? `横合体医療キャンパス (${tile.merged!.spanX}×${tile.merged!.spanZ}) · 幸福+${baseB + mergeB}` : `医療幸福度 +${baseB}`;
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
    hasWasteService: tile.hasWasteService,
    hasWaterPipe: tile.hasWaterPipe,
    hasPowerCable: tile.hasPowerCable,
    hasCanal: tile.hasCanal,
    hasSubwayTunnel: tile.hasSubwayTunnel,
    isBridgeLightUp: tile.isBridgeLightUp,
    requiresPower,
    requiresWater,
    requiresWaste,
    connectedToPowerGrid: tile.connectedToPowerGrid || Boolean(tile.elevatedRoad?.connectedToPowerGrid),
    connectedToWaterGrid: tile.connectedToWaterGrid || Boolean(tile.elevatedRoad?.connectedToWaterGrid),
    hasRoadAccess: tile.hasRoadAccess,
    ruined: tile.ruined,
    happiness: tile.happiness,
    dissatisfaction,
    landValue: tile.landValue,
    pollution: tile.pollution,
    trafficLoad,
    congested,
    upgradeProgress: Math.round(tile.upgradeProgress),
    upgradeCost: upgradeInfo ? upgradeInfo.cost : null,
    upgradeBenefit: upgradeInfo ? upgradeInfo.benefit : null,
    performanceText,
    mergedSpan: tile.merged ? `${tile.merged.spanX}×${tile.merged.spanZ}` : null,
    taxContribution,
    upkeepCost,
    environmentVerdict,
  };
}

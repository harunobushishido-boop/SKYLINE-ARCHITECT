export const GRID_SIZE = 36;
export const SECTOR_SIZE = 12;
export const SECTOR_COUNT = 3; // 3 x 3 sectors = 36 x 36 tiles
export const TILE_SIZE = 4;
export const INITIAL_FUNDS = 50000;

export type GameScreenState = 'title' | 'playing' | 'paused';
export type InfoViewMode = 'normal' | 'utility' | 'traffic';
export type TimeOfDayMode = 'day' | 'sunset' | 'night';
export type SimSpeed = 0 | 1 | 2 | 3;
export type RoadElevation = 0 | 1 | 2; // 0 = 0m ground, 1 = +5m ramp/wall, 2 = +10m elevated viaduct

export type ToolCategory = 'inspect' | 'road' | 'zone' | 'utility' | 'civic' | 'terrain' | 'expand' | 'bulldoze';

export type ToolId =
  | 'inspect'
  | 'road'
  | 'zone_residential'
  | 'zone_commercial'
  | 'zone_industrial'
  | 'dezone'
  | 'water_pipe'
  | 'power_cable'
  | 'wind_turbine'
  | 'solar_plant'
  | 'coal_plant'
  | 'water_tower'
  | 'sewage_plant'
  | 'garbage_dump'
  | 'recycling_center'
  | 'park_small'
  | 'fountain_plaza'
  | 'school'
  | 'hospital'
  | 'police_station'
  | 'fire_station'
  | 'bus_depot'
  | 'terrain_raise'
  | 'terrain_lower'
  | 'terrain_level'
  | 'plant_tree'
  | 'expand_area'
  | 'bulldoze';

export type ZoneType = 'residential' | 'commercial' | 'industrial';

export type StructureType =
  | 'none'
  | 'road'
  | 'residential'
  | 'commercial'
  | 'industrial'
  | 'wind_turbine'
  | 'solar_plant'
  | 'coal_plant'
  | 'water_tower'
  | 'sewage_plant'
  | 'garbage_dump'
  | 'recycling_center'
  | 'park_small'
  | 'fountain_plaza'
  | 'school'
  | 'hospital'
  | 'police_station'
  | 'fire_station'
  | 'bus_depot';

export interface ToolSpec {
  id: ToolId;
  category: ToolCategory;
  name: string;
  shortDesc: string;
  cost: number;
  upkeep: number;
  powerOutput: number;
  powerUse: number;
  waterOutput: number;
  waterUse: number;
  landValueBoost: number;
  landValueRadius: number;
  pollution: number;
  pollutionRadius: number;
  hotkey?: string;
}

export const TOOL_SPECS: Record<ToolId, ToolSpec> = {
  inspect: {
    id: 'inspect',
    category: 'inspect',
    name: '調査・選択',
    shortDesc: '建物の詳細情報を表示',
    cost: 0,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
    hotkey: 'Q',
  },
  road: {
    id: 'road',
    category: 'road',
    name: '一般道路',
    shortDesc: '自動接続・車両とインフラを供給',
    cost: 40,
    upkeep: 2,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
    hotkey: '1',
  },
  zone_residential: {
    id: 'zone_residential',
    category: 'zone',
    name: '住宅区画',
    shortDesc: '市民が住み税収を生む緑区画',
    cost: 30,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 4,
    waterOutput: 0,
    waterUse: 4,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
    hotkey: '2',
  },
  zone_commercial: {
    id: 'zone_commercial',
    category: 'zone',
    name: '商業区画',
    shortDesc: '買い物客を集め雇用を生む青区画',
    cost: 40,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 6,
    waterOutput: 0,
    waterUse: 5,
    landValueBoost: 2,
    landValueRadius: 1,
    pollution: 0,
    pollutionRadius: 0,
    hotkey: '3',
  },
  zone_industrial: {
    id: 'zone_industrial',
    category: 'zone',
    name: '工業区画',
    shortDesc: '商品を生産・騒音と汚染あり',
    cost: 40,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 8,
    waterOutput: 0,
    waterUse: 6,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 26,
    pollutionRadius: 3,
    hotkey: '4',
  },
  dezone: {
    id: 'dezone',
    category: 'zone',
    name: '区画解除',
    shortDesc: '指定された区画を解除',
    cost: 0,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
    hotkey: 'X',
  },
  water_pipe: {
    id: 'water_pipe',
    category: 'utility',
    name: '水道管',
    shortDesc: '道路の下や地中に水道管を敷設',
    cost: 10,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
  },
  power_cable: {
    id: 'power_cable',
    category: 'utility',
    name: '地中送電線',
    shortDesc: '道路の下や地中に送電ケーブルを敷設',
    cost: 10,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
  },
  wind_turbine: {
    id: 'wind_turbine',
    category: 'utility',
    name: '風力タービン',
    shortDesc: 'クリーン発電 +45 MW',
    cost: 450,
    upkeep: 25,
    powerOutput: 45,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 2,
    landValueRadius: 2,
    pollution: 0,
    pollutionRadius: 0,
    hotkey: '5',
  },
  solar_plant: {
    id: 'solar_plant',
    category: 'utility',
    name: '太陽光発電所',
    shortDesc: '無公害クリーン発電 +95 MW',
    cost: 850,
    upkeep: 35,
    powerOutput: 95,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 1,
    landValueBoost: 3,
    landValueRadius: 2,
    pollution: 0,
    pollutionRadius: 0,
  },
  coal_plant: {
    id: 'coal_plant',
    category: 'utility',
    name: '石炭発電所',
    shortDesc: '大出力発電 +140 MW（汚染あり）',
    cost: 1200,
    upkeep: 70,
    powerOutput: 140,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 8,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 34,
    pollutionRadius: 4,
    hotkey: '6',
  },
  water_tower: {
    id: 'water_tower',
    category: 'utility',
    name: '給水塔',
    shortDesc: '水道網へ給水 +90 kL (LvUP可)',
    cost: 500,
    upkeep: 25,
    powerOutput: 0,
    powerUse: 4,
    waterOutput: 90,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
    hotkey: '7',
  },
  sewage_plant: {
    id: 'sewage_plant',
    category: 'utility',
    name: '下水処理場',
    shortDesc: '汚水浄化・再生水 +75 kL (LvUP可)',
    cost: 780,
    upkeep: 36,
    powerOutput: 0,
    powerUse: 6,
    waterOutput: 75,
    waterUse: 0,
    landValueBoost: 4,
    landValueRadius: 3,
    pollution: -18,
    pollutionRadius: 4,
  },
  garbage_dump: {
    id: 'garbage_dump',
    category: 'utility',
    name: 'ごみ処理場',
    shortDesc: 'ごみ焼却処理 & 余熱発電 +24 MW (LvUP可)',
    cost: 720,
    upkeep: 35,
    powerOutput: 24,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 4,
    landValueBoost: -3,
    landValueRadius: 2,
    pollution: 12,
    pollutionRadius: 2,
  },
  recycling_center: {
    id: 'recycling_center',
    category: 'utility',
    name: 'リサイクル工場',
    shortDesc: '周辺公害を強力浄化・環境改善',
    cost: 650,
    upkeep: 30,
    powerOutput: 0,
    powerUse: 6,
    waterOutput: 0,
    waterUse: 4,
    landValueBoost: 6,
    landValueRadius: 3,
    pollution: -22,
    pollutionRadius: 5,
  },
  park_small: {
    id: 'park_small',
    category: 'civic',
    name: '小さな公園',
    shortDesc: '周囲の地価と幸福度を上昇',
    cost: 280,
    upkeep: 12,
    powerOutput: 0,
    powerUse: 1,
    waterOutput: 0,
    waterUse: 2,
    landValueBoost: 22,
    landValueRadius: 3,
    pollution: -8,
    pollutionRadius: 2,
    hotkey: '8',
  },
  fountain_plaza: {
    id: 'fountain_plaza',
    category: 'civic',
    name: '噴水広場',
    shortDesc: '広範囲の地価と魅力を大きく上昇',
    cost: 560,
    upkeep: 24,
    powerOutput: 0,
    powerUse: 2,
    waterOutput: 0,
    waterUse: 5,
    landValueBoost: 34,
    landValueRadius: 4,
    pollution: -10,
    pollutionRadius: 2,
    hotkey: '9',
  },
  school: {
    id: 'school',
    category: 'civic',
    name: '市立学校',
    shortDesc: '教育充実・周辺建物の成長速度UP',
    cost: 700,
    upkeep: 40,
    powerOutput: 0,
    powerUse: 5,
    waterOutput: 0,
    waterUse: 4,
    landValueBoost: 24,
    landValueRadius: 5,
    pollution: 0,
    pollutionRadius: 0,
  },
  hospital: {
    id: 'hospital',
    category: 'civic',
    name: '総合病院',
    shortDesc: '市民の健康・幸福度と地価を大幅UP',
    cost: 1100,
    upkeep: 65,
    powerOutput: 0,
    powerUse: 9,
    waterOutput: 0,
    waterUse: 8,
    landValueBoost: 28,
    landValueRadius: 6,
    pollution: 0,
    pollutionRadius: 0,
  },
  police_station: {
    id: 'police_station',
    category: 'civic',
    name: '警察署',
    shortDesc: '治安向上・地価と幸福度アップ',
    cost: 750,
    upkeep: 45,
    powerOutput: 0,
    powerUse: 5,
    waterOutput: 0,
    waterUse: 3,
    landValueBoost: 25,
    landValueRadius: 5,
    pollution: 0,
    pollutionRadius: 0,
  },
  fire_station: {
    id: 'fire_station',
    category: 'civic',
    name: '消防署',
    shortDesc: '防災体制・周辺安心度アップ',
    cost: 750,
    upkeep: 45,
    powerOutput: 0,
    powerUse: 5,
    waterOutput: 0,
    waterUse: 4,
    landValueBoost: 20,
    landValueRadius: 5,
    pollution: 0,
    pollutionRadius: 0,
  },
  bus_depot: {
    id: 'bus_depot',
    category: 'road',
    name: 'バス営業所',
    shortDesc: '市バス運行で周囲の渋滞を35%緩和',
    cost: 680,
    upkeep: 38,
    powerOutput: 0,
    powerUse: 4,
    waterOutput: 0,
    waterUse: 3,
    landValueBoost: 12,
    landValueRadius: 4,
    pollution: 2,
    pollutionRadius: 2,
  },
  terrain_raise: {
    id: 'terrain_raise',
    category: 'terrain',
    name: '地形隆起',
    shortDesc: '土地を盛り上げて丘や堤防を作る',
    cost: 25,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
  },
  terrain_lower: {
    id: 'terrain_lower',
    category: 'terrain',
    name: '地形掘削',
    shortDesc: '土地を掘り下げて谷や水路を作る',
    cost: 25,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
  },
  terrain_level: {
    id: 'terrain_level',
    category: 'terrain',
    name: '整地',
    shortDesc: '選択範囲の高さを平らに均す',
    cost: 20,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
  },
  plant_tree: {
    id: 'plant_tree',
    category: 'terrain',
    name: '植林',
    shortDesc: '木を植えて自然環境と景観を回復',
    cost: 15,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
  },
  expand_area: {
    id: 'expand_area',
    category: 'expand',
    name: 'エリア拡張',
    shortDesc: '隣接する未開放区画(12×12)を購入',
    cost: 2500,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
  },
  bulldoze: {
    id: 'bulldoze',
    category: 'bulldoze',
    name: 'ブルドーザー',
    shortDesc: '道路・配管・建物を撤去（建設費の一部返金）',
    cost: 10,
    upkeep: 0,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
    hotkey: 'B',
  },
};

export interface ElevatedRoadState {
  elevation: 1 | 2;
  mask: number; // bitmask: 1=N(z-1), 2=E(x+1), 4=S(z+1), 8=W(x-1)
  neighborHeights: [number, number, number, number]; // N, E, S, W connected road elevation (-1 if none)
  trafficLoad: number;
  congested: boolean;
  connectedToPowerGrid: boolean;
  connectedToWaterGrid: boolean;
}

export interface TileState {
  x: number;
  z: number;
  terrainHeight: number; // -1.8 (riverbed) .. 0 (flat) .. +6.0 (hilltop)
  treeDensity: number; // 0 = cleared, 1 = normal woodland, 2 = dense planted forest
  zone: ZoneType | null;
  structure: StructureType;
  level: 0 | 1 | 2 | 3; // 0 = empty/road/unbuilt zone, 1-3 = zone building level or 1 for civic/utility
  variant: number; // deterministic 0..3 visual variation seed
  roadMask: number; // bitmask: 1=N(z-1), 2=E(x+1), 4=S(z+1), 8=W(x-1)
  elevatedRoad: ElevatedRoadState | null;
  hasWaterPipe: boolean;
  hasPowerCable: boolean;
  hasRoadAccess: boolean;
  connectedToPowerGrid: boolean;
  connectedToWaterGrid: boolean;
  hasPower: boolean;
  hasWater: boolean;
  ruined: boolean;
  unservicedDays: number;
  upgradeProgress: number; // 0..100
  landValue: number; // 0..100
  pollution: number; // 0..100
  trafficLoad: number; // 0..100
  congested: boolean;
  happiness: number; // 0..100
  occupants: number; // residents or workers
}

export interface RCIDemand {
  residential: number; // -100..100
  commercial: number; // -100..100
  industrial: number; // -100..100
}

export interface CarRoute {
  id: number;
  path: Array<{ x: number; z: number; elevation?: RoadElevation }>;
  colorIndex: number;
  speed: number;
}

export interface CityMetrics {
  population: number;
  jobs: number;
  commercialJobs: number;
  industrialJobs: number;
  happiness: number;
  powerProduced: number;
  powerConsumed: number;
  waterProduced: number;
  waterConsumed: number;
  wasteProduced: number;
  wasteCapacity: number;
  dailyTaxIncome: number;
  dailyUpkeep: number;
  dailyNetIncome: number;
  congestedRoads: number;
  ruinedBuildings: number;
}

export interface TaxRates {
  residential: number; // 5..18 (%)
  commercial: number; // 5..18 (%)
  industrial: number; // 5..18 (%)
}

export interface CityOrdinances {
  freeTransit: boolean;
  ecoConservation: boolean;
  beautification: boolean;
}

export interface CityState {
  cityName: string;
  day: number;
  hour: number; // 0..23
  funds: number;
  grid: TileState[][]; // [z][x]
  unlockedSectors: boolean[][]; // [3][3] map sectors
  taxRates: TaxRates;
  ordinances: CityOrdinances;
  loanBalance: number;
  achievedMilestones: number[];
  rci: RCIDemand;
  metrics: CityMetrics;
  activeCarRoutes: CarRoute[];
  revision: number; // incremented on topology/building/pipe changes
  terrainRevision: number; // incremented when terrain heights or sector unlocks change
}

export interface TileInspectorInfo {
  x: number;
  z: number;
  structure: StructureType;
  title: string;
  subtitle: string;
  categoryLabel: string;
  level: number;
  maxLevel: number;
  occupants: number;
  occupantLabel: string;
  hasPower: boolean;
  hasWater: boolean;
  hasWaterPipe: boolean;
  hasPowerCable: boolean;
  requiresPower: boolean;
  requiresWater: boolean;
  connectedToPowerGrid: boolean;
  connectedToWaterGrid: boolean;
  hasRoadAccess: boolean;
  ruined: boolean;
  happiness: number;
  landValue: number;
  pollution: number;
  trafficLoad: number;
  congested: boolean;
  upgradeProgress: number;
  upgradeCost: number | null;
  upgradeBenefit: string | null;
  performanceText: string | null;
  taxContribution: number;
  upkeepCost: number;
  environmentVerdict: string;
}

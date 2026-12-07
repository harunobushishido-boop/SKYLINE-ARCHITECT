import {
  AIRPORT_COST,
  CAMPAIGN_STAGE_COST,
  CANAL_COST,
  CANAL_UPKEEP,
  CRUISE_PIER_COST,
  FISHING_HARBOR_COST,
  FOOD_STALL_COST,
  GALLERY_STREET_COST,
  HELIPORT_COST,
  LIGHTHOUSE_COST,
  LIGHTHOUSE_UPKEEP,
  LIGHTUP_COST,
  PROMENADE_COST,
  PROMENADE_UPKEEP,
  SIGHTSEEING_BUS_COST,
  START_FUNDS,
  SUBWAY_COST,
  SUBWAY_ST_COST,
  SUBWAY_XFER_COST,
  WATERBUS_STOP_COST,
  WEDDING_COST,
} from './constants';

export const GRID_SIZE = 36;
export const SECTOR_SIZE = 12;
export const SECTOR_COUNT = 3; // 3 x 3 sectors = 36 x 36 tiles
export const TILE_SIZE = 4;
export const INITIAL_FUNDS = START_FUNDS;

export type GameScreenState = 'title' | 'playing' | 'paused';
export type InfoViewMode = 'normal' | 'utility' | 'traffic' | 'underground';
export type LayerMode = 'ground' | 'elevated' | 'underground';
export type TimeOfDayMode = 'day' | 'sunset' | 'night';
export type SimSpeed = 0 | 1 | 2 | 3;
export type RoadElevation = 0 | 1 | 2; // 0 = 0m ground, 1 = +5m ramp/wall, 2 = +10m elevated viaduct
export type GameMode = 'endless' | 'challenge';
export type WeatherType = 'clear' | 'heavy_rain' | 'drought';

export type ToolCategory =
  | 'inspect'
  | 'road'
  | 'zone'
  | 'merge'
  | 'utility'
  | 'civic'
  | 'park'
  | 'canal'
  | 'subway'
  | 'tourism'
  | 'terrain'
  | 'expand'
  | 'bulldoze';

export type ToolId =
  | 'inspect'
  | 'road'
  | 'zone_residential'
  | 'zone_commercial'
  | 'zone_industrial'
  | 'dezone'
  | 'merge'
  | 'water_pipe'
  | 'power_cable'
  | 'wind_turbine'
  | 'solar_plant'
  | 'geothermal_plant'
  | 'coal_plant'
  | 'water_tower'
  | 'sewage_plant'
  | 'garbage_dump'
  | 'recycling_center'
  | 'park_small'
  | 'fountain_plaza'
  | 'botanical_garden'
  | 'stadium'
  | 'ferris_wheel'
  | 'merry_go_round'
  | 'clock_tower'
  | 'sky_tower'
  | 'opera_house'
  | 'dome_pavilion'
  | 'school'
  | 'university'
  | 'library'
  | 'hospital'
  | 'police_station'
  | 'fire_station'
  | 'city_hall'
  | 'campaign_stage'
  | 'bus_depot'
  | 'train_station'
  | 'rail_track'
  | 'parking_lot'
  | 'parking_plaza'
  | 'canal_dig'
  | 'promenade'
  | 'lighthouse'
  | 'waterbus_stop'
  | 'subway_tunnel'
  | 'subway_station'
  | 'interchange_station'
  | 'airport'
  | 'heliport'
  | 'cruise_pier'
  | 'fishing_harbor'
  | 'food_stall_street'
  | 'gallery_street'
  | 'sightseeing_bus_stop'
  | 'wedding_venue'
  | 'bridge_lightup'
  | 'terrain_raise'
  | 'terrain_lower'
  | 'terrain_level'
  | 'plant_tree'
  | 'flower_garden'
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
  | 'geothermal_plant'
  | 'coal_plant'
  | 'water_tower'
  | 'sewage_plant'
  | 'garbage_dump'
  | 'recycling_center'
  | 'park_small'
  | 'fountain_plaza'
  | 'botanical_garden'
  | 'stadium'
  | 'ferris_wheel'
  | 'merry_go_round'
  | 'clock_tower'
  | 'sky_tower'
  | 'opera_house'
  | 'dome_pavilion'
  | 'school'
  | 'university'
  | 'library'
  | 'hospital'
  | 'police_station'
  | 'fire_station'
  | 'city_hall'
  | 'campaign_stage'
  | 'bus_depot'
  | 'train_station'
  | 'parking_lot'
  | 'parking_plaza'
  | 'promenade'
  | 'lighthouse'
  | 'waterbus_stop'
  | 'subway_station'
  | 'interchange_station'
  | 'airport'
  | 'heliport'
  | 'cruise_pier'
  | 'fishing_harbor'
  | 'food_stall_street'
  | 'gallery_street'
  | 'sightseeing_bus_stop'
  | 'wedding_venue'
  | 'flower_garden';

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
  geothermal_plant: {
    id: 'geothermal_plant',
    category: 'utility',
    name: '地熱発電所',
    shortDesc: '安定クリーン発電 +150 MW & 温泉給水 +25 kL',
    cost: 1450,
    upkeep: 55,
    powerOutput: 150,
    powerUse: 0,
    waterOutput: 25,
    waterUse: 0,
    landValueBoost: 6,
    landValueRadius: 2,
    pollution: 2,
    pollutionRadius: 1,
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
    shortDesc: 'ごみ資源化 120t & 周辺公害浄化',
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
    category: 'park',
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
    category: 'park',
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
  botanical_garden: {
    id: 'botanical_garden',
    category: 'park',
    name: '植物園ドーム',
    shortDesc: '環境浄化 & 地価大幅UP (+36)',
    cost: 920,
    upkeep: 34,
    powerOutput: 0,
    powerUse: 5,
    waterOutput: 0,
    waterUse: 7,
    landValueBoost: 36,
    landValueRadius: 5,
    pollution: -16,
    pollutionRadius: 4,
  },
  stadium: {
    id: 'stadium',
    category: 'park',
    name: 'スタジアム',
    shortDesc: '興行収入 +$40/日 & 魅力大幅UP',
    cost: 1850,
    upkeep: 55,
    powerOutput: 0,
    powerUse: 12,
    waterOutput: 0,
    waterUse: 10,
    landValueBoost: 42,
    landValueRadius: 6,
    pollution: 4,
    pollutionRadius: 2,
  },
  ferris_wheel: {
    id: 'ferris_wheel',
    category: 'park',
    name: '大観覧車パーク',
    shortDesc: '観光名所・不満緩和 & 商業活性化',
    cost: 1350,
    upkeep: 42,
    powerOutput: 0,
    powerUse: 9,
    waterOutput: 0,
    waterUse: 4,
    landValueBoost: 38,
    landValueRadius: 5,
    pollution: 0,
    pollutionRadius: 0,
  },
  merry_go_round: {
    id: 'merry_go_round',
    category: 'park',
    name: '回転木馬パーク',
    shortDesc: '【イベント建物】家族連れに人気の華やかな遊園地施設',
    cost: 980,
    upkeep: 28,
    powerOutput: 0,
    powerUse: 6,
    waterOutput: 0,
    waterUse: 3,
    landValueBoost: 40,
    landValueRadius: 5,
    pollution: 0,
    pollutionRadius: 0,
  },
  clock_tower: {
    id: 'clock_tower',
    category: 'park',
    name: '記念時計塔',
    shortDesc: '街の象徴モニュメント・周辺地価 +45',
    cost: 1100,
    upkeep: 22,
    powerOutput: 0,
    powerUse: 3,
    waterOutput: 0,
    waterUse: 1,
    landValueBoost: 45,
    landValueRadius: 5,
    pollution: 0,
    pollutionRadius: 0,
  },
  sky_tower: {
    id: 'sky_tower',
    category: 'park',
    name: 'スカイ展望タワー',
    shortDesc: '【イベント建物】街を一望する超高層ランドマーク (+52地価)',
    cost: 2200,
    upkeep: 55,
    powerOutput: 0,
    powerUse: 14,
    waterOutput: 0,
    waterUse: 6,
    landValueBoost: 52,
    landValueRadius: 7,
    pollution: 0,
    pollutionRadius: 0,
  },
  opera_house: {
    id: 'opera_house',
    category: 'park',
    name: '市民オペラハウス',
    shortDesc: '【イベント建物】美しい帆屋根の芸術殿堂・幸福度大幅UP',
    cost: 1950,
    upkeep: 48,
    powerOutput: 0,
    powerUse: 11,
    waterOutput: 0,
    waterUse: 6,
    landValueBoost: 48,
    landValueRadius: 6,
    pollution: 0,
    pollutionRadius: 0,
  },
  dome_pavilion: {
    id: 'dome_pavilion',
    category: 'park',
    name: 'クリスタルパビリオン',
    shortDesc: '【イベント建物】光とガラスの博覧会記念館 (+50地価)',
    cost: 1750,
    upkeep: 42,
    powerOutput: 0,
    powerUse: 10,
    waterOutput: 0,
    waterUse: 5,
    landValueBoost: 50,
    landValueRadius: 6,
    pollution: -6,
    pollutionRadius: 4,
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
  university: {
    id: 'university',
    category: 'civic',
    name: '市立大学',
    shortDesc: '高等教育・成長大幅UP & 税収向上',
    cost: 1650,
    upkeep: 75,
    powerOutput: 0,
    powerUse: 11,
    waterOutput: 0,
    waterUse: 9,
    landValueBoost: 32,
    landValueRadius: 7,
    pollution: 0,
    pollutionRadius: 0,
  },
  library: {
    id: 'library',
    category: 'civic',
    name: '中央図書館',
    shortDesc: '文化満足度UP・不満解消 & 地価+20',
    cost: 580,
    upkeep: 26,
    powerOutput: 0,
    powerUse: 3,
    waterOutput: 0,
    waterUse: 2,
    landValueBoost: 20,
    landValueRadius: 4,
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
  city_hall: {
    id: 'city_hall',
    category: 'civic',
    name: '市役所',
    shortDesc: '広域不満度軽減 & 行政効率UP',
    cost: 1500,
    upkeep: 60,
    powerOutput: 0,
    powerUse: 8,
    waterOutput: 0,
    waterUse: 6,
    landValueBoost: 30,
    landValueRadius: 7,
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
  train_station: {
    id: 'train_station',
    category: 'road',
    name: '鉄道駅',
    shortDesc: '線路に接続して電車運行・広域渋滞緩和',
    cost: 1400,
    upkeep: 65,
    powerOutput: 0,
    powerUse: 10,
    waterOutput: 0,
    waterUse: 5,
    landValueBoost: 26,
    landValueRadius: 6,
    pollution: 3,
    pollutionRadius: 2,
  },
  rail_track: {
    id: 'rail_track',
    category: 'road',
    name: '鉄道線路',
    shortDesc: '電車が走る線路（道路とは踏切・川は鉄橋）',
    cost: 35,
    upkeep: 1,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 1,
    pollutionRadius: 1,
  },
  parking_lot: {
    id: 'parking_lot',
    category: 'road',
    name: '平面駐車場',
    shortDesc: '車の目的地・周辺の路上渋滞を18%緩和',
    cost: 180,
    upkeep: 8,
    powerOutput: 0,
    powerUse: 1,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 5,
    landValueRadius: 2,
    pollution: 1,
    pollutionRadius: 1,
  },
  parking_plaza: {
    id: 'parking_plaza',
    category: 'road',
    name: '立体駐車場',
    shortDesc: '周辺の路上渋滞を25%緩和',
    cost: 420,
    upkeep: 18,
    powerOutput: 0,
    powerUse: 3,
    waterOutput: 0,
    waterUse: 1,
    landValueBoost: 8,
    landValueRadius: 3,
    pollution: 2,
    pollutionRadius: 1,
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
  flower_garden: {
    id: 'flower_garden',
    category: 'terrain',
    name: '季節の花畑',
    shortDesc: '花壇で街を彩り地価+14・環境改善',
    cost: 90,
    upkeep: 3,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 1,
    landValueBoost: 14,
    landValueRadius: 2,
    pollution: -5,
    pollutionRadius: 2,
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
  merge: {
    id: 'merge',
    category: 'merge',
    name: '建物合体',
    shortDesc: '横に隣接する同種の建物2つを選択して2×1合体',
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
    hotkey: 'M',
  },
  campaign_stage: {
    id: 'campaign_stage',
    category: 'civic',
    name: '選挙の演説設営',
    shortDesc: '選挙3日前のみ建設可・支持率を大きく押し上げ',
    cost: CAMPAIGN_STAGE_COST,
    upkeep: 10,
    powerOutput: 0,
    powerUse: 4,
    waterOutput: 0,
    waterUse: 1,
    landValueBoost: 12,
    landValueRadius: 4,
    pollution: 0,
    pollutionRadius: 0,
  },
  canal_dig: {
    id: 'canal_dig',
    category: 'canal',
    name: '運河掘削',
    shortDesc: '海・川・既存運河に接続して水路を掘る（道路交差は橋）',
    cost: CANAL_COST,
    upkeep: CANAL_UPKEEP,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 6,
    landValueRadius: 2,
    pollution: 0,
    pollutionRadius: 0,
  },
  promenade: {
    id: 'promenade',
    category: 'canal',
    name: '運河沿い遊歩道',
    shortDesc: '水辺隣接のみ・街灯/ベンチ/花壇で地価+幸福UP',
    cost: PROMENADE_COST,
    upkeep: PROMENADE_UPKEEP,
    powerOutput: 0,
    powerUse: 1,
    waterOutput: 0,
    waterUse: 1,
    landValueBoost: 16,
    landValueRadius: 2,
    pollution: -6,
    pollutionRadius: 2,
  },
  lighthouse: {
    id: 'lighthouse',
    category: 'canal',
    name: '海辺の灯台',
    shortDesc: '海辺隣接のみ・夜間ライトで幸福度+6% & 地価UP',
    cost: LIGHTHOUSE_COST,
    upkeep: LIGHTHOUSE_UPKEEP,
    powerOutput: 0,
    powerUse: 5,
    waterOutput: 0,
    waterUse: 2,
    landValueBoost: 26,
    landValueRadius: 4,
    pollution: 0,
    pollutionRadius: 0,
  },
  waterbus_stop: {
    id: 'waterbus_stop',
    category: 'canal',
    name: '水上バス乗り場',
    shortDesc: '2駅で往復・3駅以上の周回航路で幸福度+8% & 乗船視点',
    cost: WATERBUS_STOP_COST,
    upkeep: 24,
    powerOutput: 0,
    powerUse: 3,
    waterOutput: 0,
    waterUse: 2,
    landValueBoost: 18,
    landValueRadius: 3,
    pollution: 0,
    pollutionRadius: 0,
  },
  subway_tunnel: {
    id: 'subway_tunnel',
    category: 'subway',
    name: '地下トンネル',
    shortDesc: '川や建物の下も掘れる地下鉄トンネル路線',
    cost: SUBWAY_COST,
    upkeep: 1,
    powerOutput: 0,
    powerUse: 0,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 0,
    landValueRadius: 0,
    pollution: 0,
    pollutionRadius: 0,
  },
  subway_station: {
    id: 'subway_station',
    category: 'subway',
    name: '地下鉄駅',
    shortDesc: '地下4路線まで対応・半径3マスの渋滞を大幅緩和',
    cost: SUBWAY_ST_COST,
    upkeep: 45,
    powerOutput: 0,
    powerUse: 8,
    waterOutput: 0,
    waterUse: 3,
    landValueBoost: 22,
    landValueRadius: 3,
    pollution: 0,
    pollutionRadius: 0,
  },
  interchange_station: {
    id: 'interchange_station',
    category: 'subway',
    name: '乗換駅ターミナル',
    shortDesc: '地上鉄道駅と地下鉄を相互接続する大型ハブ',
    cost: SUBWAY_XFER_COST,
    upkeep: 65,
    powerOutput: 0,
    powerUse: 12,
    waterOutput: 0,
    waterUse: 5,
    landValueBoost: 30,
    landValueRadius: 4,
    pollution: 0,
    pollutionRadius: 0,
  },
  airport: {
    id: 'airport',
    category: 'tourism',
    name: '地方空港',
    shortDesc: '航空運賃収入と商業観光需要を大きく拡大',
    cost: AIRPORT_COST,
    upkeep: 120,
    powerOutput: 0,
    powerUse: 16,
    waterOutput: 0,
    waterUse: 8,
    landValueBoost: 24,
    landValueRadius: 6,
    pollution: 18,
    pollutionRadius: 4,
  },
  heliport: {
    id: 'heliport',
    category: 'tourism',
    name: 'ヘリポート',
    shortDesc: '観光ヘリ発着・夜の観覧飛行便＆花火夜景フライト解禁',
    cost: HELIPORT_COST,
    upkeep: 55,
    powerOutput: 0,
    powerUse: 7,
    waterOutput: 0,
    waterUse: 3,
    landValueBoost: 18,
    landValueRadius: 4,
    pollution: 6,
    pollutionRadius: 2,
  },
  cruise_pier: {
    id: 'cruise_pier',
    category: 'tourism',
    name: 'クルーズ桟橋',
    shortDesc: '水辺隣接・客船寄港で観光収入UP＆港の式場を解放',
    cost: CRUISE_PIER_COST,
    upkeep: 65,
    powerOutput: 0,
    powerUse: 8,
    waterOutput: 0,
    waterUse: 6,
    landValueBoost: 28,
    landValueRadius: 5,
    pollution: 4,
    pollutionRadius: 2,
  },
  fishing_harbor: {
    id: 'fishing_harbor',
    category: 'tourism',
    name: '漁港',
    shortDesc: '水辺隣接・夜間の水揚げで安定した港湾収入を獲得',
    cost: FISHING_HARBOR_COST,
    upkeep: 22,
    powerOutput: 0,
    powerUse: 3,
    waterOutput: 0,
    waterUse: 2,
    landValueBoost: 10,
    landValueRadius: 3,
    pollution: 2,
    pollutionRadius: 1,
  },
  food_stall_street: {
    id: 'food_stall_street',
    category: 'tourism',
    name: '屋台通り',
    shortDesc: '祭典や花火の夜に観光売上が急増する賑わい通り',
    cost: FOOD_STALL_COST,
    upkeep: 14,
    powerOutput: 0,
    powerUse: 3,
    waterOutput: 0,
    waterUse: 3,
    landValueBoost: 18,
    landValueRadius: 3,
    pollution: 1,
    pollutionRadius: 1,
  },
  gallery_street: {
    id: 'gallery_street',
    category: 'tourism',
    name: 'ギャラリー通り',
    shortDesc: '文化芸術プロムナード・地価と観光魅力を向上',
    cost: GALLERY_STREET_COST,
    upkeep: 18,
    powerOutput: 0,
    powerUse: 4,
    waterOutput: 0,
    waterUse: 2,
    landValueBoost: 24,
    landValueRadius: 4,
    pollution: 0,
    pollutionRadius: 0,
  },
  sightseeing_bus_stop: {
    id: 'sightseeing_bus_stop',
    category: 'tourism',
    name: '観光バス停',
    shortDesc: '周囲の観光施設と連携して入場・運賃収入を増加',
    cost: SIGHTSEEING_BUS_COST,
    upkeep: 16,
    powerOutput: 0,
    powerUse: 2,
    waterOutput: 0,
    waterUse: 1,
    landValueBoost: 14,
    landValueRadius: 3,
    pollution: 1,
    pollutionRadius: 1,
  },
  wedding_venue: {
    id: 'wedding_venue',
    category: 'tourism',
    name: '港の式場',
    shortDesc: 'クルーズ桟橋で解放・定期船上挙式で幸福度急上昇＆絵葉書獲得',
    cost: WEDDING_COST,
    upkeep: 60,
    powerOutput: 0,
    powerUse: 8,
    waterOutput: 0,
    waterUse: 6,
    landValueBoost: 36,
    landValueRadius: 5,
    pollution: 0,
    pollutionRadius: 0,
  },
  bridge_lightup: {
    id: 'bridge_lightup',
    category: 'tourism',
    name: '橋のライトアップ',
    shortDesc: '高架橋・川橋を夜間に美しく発光させる装飾設備',
    cost: LIGHTUP_COST,
    upkeep: 4,
    powerOutput: 0,
    powerUse: 1,
    waterOutput: 0,
    waterUse: 0,
    landValueBoost: 8,
    landValueRadius: 2,
    pollution: 0,
    pollutionRadius: 0,
  },
  bulldoze: {
    id: 'bulldoze',
    category: 'bulldoze',
    name: 'ブルドーザー',
    shortDesc: '道路・配管・運河・建物を撤去（建設費の一部返金）',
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

export interface TileMergeInfo {
  role: 'origin' | 'part';
  originX: number;
  originZ: number;
  spanX: 1 | 2;
  spanZ: 1 | 2;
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
  hasRail: boolean;
  railMask: number; // bitmask: 1=N(z-1), 2=E(x+1), 4=S(z+1), 8=W(x-1)
  elevatedRoad: ElevatedRoadState | null;
  hasWaterPipe: boolean;
  hasPowerCable: boolean;
  hasCanal: boolean;
  canalMask: number;
  hasSubwayTunnel: boolean;
  subwayMask: number;
  isBridgeLightUp: boolean;
  hasRoadAccess: boolean;
  connectedToPowerGrid: boolean;
  connectedToWaterGrid: boolean;
  hasPower: boolean;
  hasWater: boolean;
  hasWasteService: boolean;
  ruined: boolean;
  unservicedDays: number;
  upgradeProgress: number; // 0..100
  landValue: number; // 0..100
  pollution: number; // 0..100
  trafficLoad: number; // 0..100
  congested: boolean;
  happiness: number; // 0..100
  occupants: number; // residents or workers
  merged: TileMergeInfo | null;
}

export interface RCIDemand {
  residential: number; // -100..100
  commercial: number; // -100..100
  industrial: number; // -100..100
}

export interface CarRoute {
  id: number;
  routeKey?: string;
  turnaroundIdx?: number;
  path: Array<{ x: number; z: number; elevation?: RoadElevation }>;
  colorIndex: number;
  speed: number;
}

export interface TrainRoute {
  id: number;
  path: Array<{ x: number; z: number }>;
  carCount: number;
  colorIndex: number;
  speed: number;
}

export interface WaterbusRoute {
  id: number;
  stopCoords: Array<{ x: number; z: number }>;
  path: Array<{ x: number; z: number }>;
  isLoop: boolean;
  speed: number;
  capacity: number;
  passengers: number;
}

export interface SubwayRoute {
  id: number;
  lineIndex: number;
  colorHex: string;
  path: Array<{ x: number; z: number }>;
  speed: number;
  carCount: number;
}

export interface IncomeBreakdown {
  tax: number;
  waterbusFares: number;
  airHeliFares: number;
  sightseeingRevenue: number;
  fishingHarbor: number;
  landmarkTickets: number;
  sisterCityBonusPct: number;
}

export interface CityMetrics {
  population: number;
  jobs: number;
  commercialJobs: number;
  industrialJobs: number;
  happiness: number;
  dissatisfaction: number;
  approval: number;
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
  incomeBreakdown: IncomeBreakdown;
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
  waterSaving: boolean;
  nightTourism: boolean;
}

export type OrdinanceKey = keyof CityOrdinances;

export interface OrdinanceHearingResult {
  key: OrdinanceKey;
  inFavor: number;
  opposed: number;
  effectMultiplier: number; // 1.0 or 0.5 when opposed > inFavor
  canRepeal: boolean;
  heldOnDay: number;
}

export interface ElectionState {
  nextElectionDay: number;
  lastApproval: number;
  lastElectionWon: boolean;
  taxPenaltyDaysRemaining: number;
  campaignBoost: number;
  history: Array<{ day: number; approval: number; won: boolean }>;
}

export interface WeatherState {
  current: WeatherType;
  daysUntilChange: number;
  happinessPenalty: number;
}

export interface SisterCityInfo {
  id: string;
  name: string;
  establishedDay: number;
  studentName: string;
}

export interface AlbumEntry {
  id: string;
  kind: 'wedding_postcard' | 'night_photo';
  day: number;
  title: string;
  caption: string;
  imageDataUrl?: string;
}

export interface TrackedAgentTarget {
  kind: 'citizen' | 'student';
  name: string;
  homeX: number;
  homeZ: number;
  destX: number;
  destZ: number;
  startedDay: number;
  originCity?: string;
}

export interface ChallengeResult {
  outcome: 'victory' | 'bankruptcy';
  finalDay: number;
  finalPopulation: number;
  finalFunds: number;
  finalHappiness: number;
  finalApproval: number;
  score: number;
  isNewRecord: boolean;
}

export interface CityEventInfo {
  id: string;
  title: string;
  subtitle: string;
  bonusFunds: number;
  unlockedTool: ToolId | null;
  unlockedLabel: string | null;
  daysRemaining: number;
}

export interface CityState {
  cityName: string;
  day: number;
  hour: number; // 0..23
  funds: number;
  gameMode: GameMode;
  runSeed: number;
  grid: TileState[][]; // [z][x]
  unlockedSectors: boolean[][]; // [3][3] map sectors
  taxRates: TaxRates;
  ordinances: CityOrdinances;
  ordinanceHearings: Partial<Record<OrdinanceKey, OrdinanceHearingResult>>;
  ordinanceRepealedDay: Partial<Record<OrdinanceKey, number>>;
  activeOrdinancePool: OrdinanceKey[];
  loanBalance: number;
  achievedMilestones: number[];
  unlockedSpecialTools: ToolId[];
  activeEvent: CityEventInfo | null;
  election: ElectionState;
  weather: WeatherState;
  waterbusStopsQueue: Record<string, number>;
  waterbusRoutes: WaterbusRoute[];
  subwayRoutes: SubwayRoute[];
  sisterCities: SisterCityInfo[];
  brochuresDistributed: number;
  weddingPostcardCount: number;
  weddingActiveDays: number;
  fireworksTonight: boolean;
  nightHeliActiveDays: number;
  fireworksHeliActiveDays: number;
  album: AlbumEntry[];
  trackedCitizen: TrackedAgentTarget | null;
  trackedStudent: TrackedAgentTarget | null;
  negativeFundsDays: number;
  bestPopulation: number;
  challengeResult: ChallengeResult | null;
  rci: RCIDemand;
  metrics: CityMetrics;
  activeCarRoutes: CarRoute[];
  activeTrainRoutes: TrainRoute[];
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
  hasWasteService: boolean;
  hasWaterPipe: boolean;
  hasPowerCable: boolean;
  hasCanal: boolean;
  hasSubwayTunnel: boolean;
  isBridgeLightUp: boolean;
  requiresPower: boolean;
  requiresWater: boolean;
  requiresWaste: boolean;
  connectedToPowerGrid: boolean;
  connectedToWaterGrid: boolean;
  hasRoadAccess: boolean;
  ruined: boolean;
  happiness: number;
  dissatisfaction: number;
  landValue: number;
  pollution: number;
  trafficLoad: number;
  congested: boolean;
  upgradeProgress: number;
  upgradeCost: number | null;
  upgradeBenefit: string | null;
  performanceText: string | null;
  mergedSpan: string | null;
  taxContribution: number;
  upkeepCost: number;
  environmentVerdict: string;
}

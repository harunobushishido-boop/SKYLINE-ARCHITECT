import {
  DEFAULT_ORDINANCES,
  DEFAULT_TAX_RATES,
  WATER_LEVEL,
  createInitialCityState,
  generateInitialTerrainHeight,
  recomputeCityNetworksAndMetrics,
  updateTrafficAndRoutes,
} from './engine';
import { applyDefault12FieldsToCity } from './systems12';
import {
  AlbumEntry,
  ChallengeResult,
  CityEventInfo,
  CityOrdinances,
  CityState,
  ElectionState,
  GRID_SIZE,
  GameMode,
  OrdinanceHearingResult,
  OrdinanceKey,
  SECTOR_COUNT,
  SisterCityInfo,
  StructureType,
  TaxRates,
  ToolId,
  TrackedAgentTarget,
  WeatherState,
  ZoneType,
} from './types';

export const AUTOSAVE_STORAGE_KEY = 'skyline_architect_autosave_v1';
export const AUTOSAVE_BACKUP_KEY = 'skyline_architect_autosave_bak_v1';
export const AUTOSAVE_STAGE_KEY = 'skyline_architect_autosave_stage_v1';
export const PROTECTED_SAVE_KEY = 'skyline_architect_protected_v1';
export const SAVE_SLOTS_KEY = 'skyline_architect_slots_v1';
export const BEST_POPULATION_KEY = 'skyline_architect_best_pop_v1';
export const MAX_MANUAL_SLOTS = 3;

export interface SavedCitySummary {
  cityName: string;
  day: number;
  population: number;
  funds: number;
  savedAt: number;
  gameMode?: GameMode;
}

export interface ManualSaveSlotInfo {
  slotIndex: number;
  summary: SavedCitySummary | null;
}

interface CompactSavedTile {
  x: number;
  z: number;
  th: number;
  td: number;
  zn?: ZoneType;
  st?: StructureType;
  lv?: 0 | 1 | 2 | 3;
  va?: number;
  el?: 1 | 2;
  rl?: 1;
  wp?: 1;
  pc?: 1;
  cn?: 1;
  sb?: 1;
  lu?: 1;
  ru?: 1;
  ud?: number;
  up?: number;
  mg?: [number, number, 1 | 2, 1 | 2, 0 | 1]; // [originX, originZ, spanX, spanZ, isOrigin]
}

interface SerializedCityPayload {
  v: 1;
  savedAt: number;
  cityName: string;
  day: number;
  hour: number;
  funds: number;
  savedPopulation?: number;
  gameMode?: GameMode;
  runSeed?: number;
  unlockedSectors: boolean[][];
  taxRates: TaxRates;
  ordinances: CityOrdinances;
  ordinanceHearings?: Partial<Record<OrdinanceKey, OrdinanceHearingResult>>;
  ordinanceRepealedDay?: Partial<Record<OrdinanceKey, number>>;
  activeOrdinancePool?: OrdinanceKey[];
  loanBalance: number;
  achievedMilestones: number[];
  unlockedSpecialTools?: ToolId[];
  activeEvent?: CityEventInfo | null;
  election?: ElectionState;
  weather?: WeatherState;
  waterbusStopsQueue?: Record<string, number>;
  sisterCities?: SisterCityInfo[];
  brochuresDistributed?: number;
  weddingPostcardCount?: number;
  weddingActiveDays?: number;
  fireworksTonight?: boolean;
  nightHeliActiveDays?: number;
  fireworksHeliActiveDays?: number;
  album?: AlbumEntry[];
  trackedCitizen?: TrackedAgentTarget | null;
  trackedStudent?: TrackedAgentTarget | null;
  negativeFundsDays?: number;
  bestPopulation?: number;
  challengeResult?: ChallengeResult | null;
  tiles: CompactSavedTile[];
}

const VALID_STRUCTURES = new Set<StructureType>([
  'none',
  'road',
  'residential',
  'commercial',
  'industrial',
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
  'campaign_stage',
  'bus_depot',
  'train_station',
  'parking_lot',
  'parking_plaza',
  'promenade',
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
  'wedding_venue',
  'flower_garden',
]);

const VALID_ZONES = new Set<ZoneType>(['residential', 'commercial', 'industrial']);

function getLocalStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function getBestPopulationRecord(): number {
  const ls = getLocalStorageSafe();
  if (!ls) return 0;
  try {
    const raw = ls.getItem(BEST_POPULATION_KEY);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  } catch {
    return 0;
  }
}

export function saveBestPopulationRecord(population: number): number {
  const current = getBestPopulationRecord();
  const next = Math.max(current, Math.max(0, Math.round(finiteOr(population, 0))));
  const ls = getLocalStorageSafe();
  if (ls) {
    try {
      ls.setItem(BEST_POPULATION_KEY, String(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function serializeCityState(state: CityState, savedAt = Date.now()): string {
  const tiles: CompactSavedTile[] = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = state.grid[z]?.[x];
      if (!t) continue;
      const defaultTh = generateInitialTerrainHeight(x, z);
      const defaultTd = defaultTh <= WATER_LEVEL ? 0 : 1;
      const defaultVa = (x * 7 + z * 13) % 4;
      const th = Number(finiteOr(t.terrainHeight, defaultTh).toFixed(2));
      const td = Math.max(0, Math.min(2, Math.round(finiteOr(t.treeDensity, defaultTd))));
      const va = Math.abs(Math.round(finiteOr(t.variant, defaultVa))) % 4;
      const ud = Math.max(0, Math.round(finiteOr(t.unservicedDays, 0)));
      const up = Math.max(0, Math.min(99, Math.round(finiteOr(t.upgradeProgress, 0))));
      const lv: 0 | 1 | 2 | 3 =
        t.level === 1 || t.level === 2 || t.level === 3
          ? t.level
          : t.structure !== 'none' && t.structure !== 'road'
            ? 1
            : 0;

      const isModified =
        Math.abs(th - defaultTh) > 0.005 ||
        td !== defaultTd ||
        t.zone !== null ||
        t.structure !== 'none' ||
        lv > 0 ||
        va !== defaultVa ||
        t.elevatedRoad !== null ||
        t.hasRail ||
        t.hasWaterPipe ||
        t.hasPowerCable ||
        t.hasCanal ||
        t.hasSubwayTunnel ||
        t.isBridgeLightUp ||
        t.merged !== null ||
        t.ruined ||
        ud > 0 ||
        up > 0;

      if (!isModified) continue;

      const entry: CompactSavedTile = {
        x,
        z,
        th,
        td,
      };
      if (t.zone) entry.zn = t.zone;
      if (t.structure !== 'none') entry.st = t.structure;
      if (lv > 0) entry.lv = lv;
      if (va !== defaultVa) entry.va = va;
      if (t.elevatedRoad) entry.el = t.elevatedRoad.elevation;
      if (t.hasRail) entry.rl = 1;
      if (t.hasWaterPipe) entry.wp = 1;
      if (t.hasPowerCable) entry.pc = 1;
      if (t.hasCanal) entry.cn = 1;
      if (t.hasSubwayTunnel) entry.sb = 1;
      if (t.isBridgeLightUp) entry.lu = 1;
      if (t.ruined) entry.ru = 1;
      if (ud > 0) entry.ud = ud;
      if (up > 0) entry.up = up;
      if (t.merged) {
        entry.mg = [
          t.merged.originX,
          t.merged.originZ,
          t.merged.spanX,
          t.merged.spanZ,
          t.merged.role === 'origin' ? 1 : 0,
        ];
      }
      tiles.push(entry);
    }
  }

  const safeDay = Math.max(1, Math.floor(finiteOr(state.day, 1)));
  const safeHour = ((Math.floor(finiteOr(state.hour, 8)) % 24) + 24) % 24;
  const safeFunds = Math.round(finiteOr(state.funds, 50000));
  const safeLoan = Math.max(0, Math.min(30000, Math.round(finiteOr(state.loanBalance, 0))));
  const safePop = Math.max(0, Math.round(finiteOr(state.metrics?.population, 0)));
  const bestPop = Math.max(safePop, state.bestPopulation ?? 0, getBestPopulationRecord());

  const payload: SerializedCityPayload = {
    v: 1,
    savedAt: finiteOr(savedAt, Date.now()),
    cityName:
      typeof state.cityName === 'string' && state.cityName.trim().length > 0
        ? state.cityName.trim().slice(0, 24)
        : 'アオゾラ市',
    day: safeDay,
    hour: safeHour,
    funds: safeFunds,
    savedPopulation: safePop,
    gameMode: state.gameMode === 'challenge' ? 'challenge' : 'endless',
    runSeed: Math.round(finiteOr(state.runSeed, 20261207)),
    unlockedSectors: state.unlockedSectors.map((r) => r.map((v) => Boolean(v))),
    taxRates: {
      residential: Math.max(5, Math.min(18, Math.round(finiteOr(state.taxRates?.residential, DEFAULT_TAX_RATES.residential)))),
      commercial: Math.max(5, Math.min(18, Math.round(finiteOr(state.taxRates?.commercial, DEFAULT_TAX_RATES.commercial)))),
      industrial: Math.max(5, Math.min(18, Math.round(finiteOr(state.taxRates?.industrial, DEFAULT_TAX_RATES.industrial)))),
    },
    ordinances: {
      freeTransit: Boolean(state.ordinances?.freeTransit),
      ecoConservation: Boolean(state.ordinances?.ecoConservation),
      beautification: Boolean(state.ordinances?.beautification),
      waterSaving: Boolean(state.ordinances?.waterSaving),
      nightTourism: Boolean(state.ordinances?.nightTourism),
    },
    ordinanceHearings: state.ordinanceHearings ?? {},
    ordinanceRepealedDay: state.ordinanceRepealedDay ?? {},
    activeOrdinancePool: state.activeOrdinancePool ?? ['freeTransit', 'ecoConservation', 'beautification'],
    loanBalance: safeLoan,
    achievedMilestones: Array.isArray(state.achievedMilestones)
      ? state.achievedMilestones.filter((m) => typeof m === 'number' && Number.isFinite(m))
      : [],
    unlockedSpecialTools: Array.isArray(state.unlockedSpecialTools)
      ? state.unlockedSpecialTools.filter((t): t is ToolId => typeof t === 'string')
      : [],
    activeEvent: state.activeEvent ?? null,
    election: state.election,
    weather: state.weather,
    waterbusStopsQueue: state.waterbusStopsQueue ?? {},
    sisterCities: state.sisterCities ?? [],
    brochuresDistributed: state.brochuresDistributed ?? 0,
    weddingPostcardCount: state.weddingPostcardCount ?? 0,
    weddingActiveDays: state.weddingActiveDays ?? 0,
    fireworksTonight: Boolean(state.fireworksTonight),
    nightHeliActiveDays: state.nightHeliActiveDays ?? 0,
    fireworksHeliActiveDays: state.fireworksHeliActiveDays ?? 0,
    album: (state.album ?? []).slice(0, 30),
    trackedCitizen: state.trackedCitizen ?? null,
    trackedStudent: state.trackedStudent ?? null,
    negativeFundsDays: state.negativeFundsDays ?? 0,
    bestPopulation: bestPop,
    challengeResult: state.challengeResult ?? null,
    tiles,
  };
  return JSON.stringify(payload);
}

export function deserializeCityState(raw: string): { state: CityState; summary: SavedCitySummary } | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SerializedCityPayload>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.tiles)) {
      return null;
    }

    const cityName =
      typeof parsed.cityName === 'string' && parsed.cityName.trim().length > 0
        ? parsed.cityName.trim().slice(0, 24)
        : 'アオゾラ市';
    const gameMode: GameMode = parsed.gameMode === 'challenge' ? 'challenge' : 'endless';
    const runSeed = typeof parsed.runSeed === 'number' && Number.isFinite(parsed.runSeed) ? parsed.runSeed : 20261207;
    const state = createInitialCityState(cityName, { gameMode, seed: runSeed });
    state.day =
      typeof parsed.day === 'number' && Number.isFinite(parsed.day) && parsed.day >= 1
        ? Math.floor(parsed.day)
        : 1;
    state.hour =
      typeof parsed.hour === 'number' && Number.isFinite(parsed.hour)
        ? ((Math.floor(parsed.hour) % 24) + 24) % 24
        : 8;
    state.funds =
      typeof parsed.funds === 'number' && Number.isFinite(parsed.funds) ? Math.round(parsed.funds) : state.funds;

    if (
      Array.isArray(parsed.unlockedSectors) &&
      parsed.unlockedSectors.length === SECTOR_COUNT &&
      parsed.unlockedSectors.every((r) => Array.isArray(r) && r.length === SECTOR_COUNT)
    ) {
      state.unlockedSectors = parsed.unlockedSectors.map((r) => r.map((v) => Boolean(v)));
      state.unlockedSectors[1][1] = true;
    }

    if (parsed.taxRates && typeof parsed.taxRates === 'object') {
      const clampTax = (v: unknown) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.max(5, Math.min(18, Math.round(v))) : 9;
      state.taxRates = {
        residential: clampTax(parsed.taxRates.residential),
        commercial: clampTax(parsed.taxRates.commercial),
        industrial: clampTax(parsed.taxRates.industrial),
      };
    }

    if (parsed.ordinances && typeof parsed.ordinances === 'object') {
      state.ordinances = {
        freeTransit: Boolean(parsed.ordinances.freeTransit),
        ecoConservation: Boolean(parsed.ordinances.ecoConservation),
        beautification: Boolean(parsed.ordinances.beautification),
        waterSaving: Boolean(parsed.ordinances.waterSaving),
        nightTourism: Boolean(parsed.ordinances.nightTourism),
      };
    }

    if (parsed.ordinanceHearings && typeof parsed.ordinanceHearings === 'object') {
      state.ordinanceHearings = parsed.ordinanceHearings;
    }
    if (parsed.ordinanceRepealedDay && typeof parsed.ordinanceRepealedDay === 'object') {
      state.ordinanceRepealedDay = parsed.ordinanceRepealedDay;
    }
    if (Array.isArray(parsed.activeOrdinancePool) && parsed.activeOrdinancePool.length > 0) {
      state.activeOrdinancePool = parsed.activeOrdinancePool;
    }

    if (typeof parsed.loanBalance === 'number' && Number.isFinite(parsed.loanBalance) && parsed.loanBalance >= 0) {
      state.loanBalance = Math.min(30000, Math.round(parsed.loanBalance));
    }

    if (Array.isArray(parsed.achievedMilestones)) {
      state.achievedMilestones = parsed.achievedMilestones.filter(
        (m): m is number => typeof m === 'number' && Number.isFinite(m),
      );
    }
    if (Array.isArray(parsed.unlockedSpecialTools)) {
      state.unlockedSpecialTools = parsed.unlockedSpecialTools.filter(
        (t): t is ToolId => typeof t === 'string' && VALID_STRUCTURES.has(t as StructureType),
      );
    }
    if (parsed.activeEvent && typeof parsed.activeEvent === 'object' && typeof parsed.activeEvent.title === 'string') {
      state.activeEvent = {
        id: String(parsed.activeEvent.id ?? 'event'),
        title: parsed.activeEvent.title,
        subtitle: String(parsed.activeEvent.subtitle ?? ''),
        bonusFunds: Math.max(0, Math.round(finiteOr(parsed.activeEvent.bonusFunds, 0))),
        unlockedTool:
          typeof parsed.activeEvent.unlockedTool === 'string' &&
          VALID_STRUCTURES.has(parsed.activeEvent.unlockedTool as StructureType)
            ? parsed.activeEvent.unlockedTool
            : null,
        unlockedLabel:
          typeof parsed.activeEvent.unlockedLabel === 'string' ? parsed.activeEvent.unlockedLabel : null,
        daysRemaining: Math.max(1, Math.min(5, Math.round(finiteOr(parsed.activeEvent.daysRemaining, 1)))),
      };
    }

    if (parsed.election && typeof parsed.election === 'object') {
      state.election = parsed.election;
    }
    if (parsed.weather && typeof parsed.weather === 'object') {
      state.weather = parsed.weather;
    }
    if (parsed.waterbusStopsQueue && typeof parsed.waterbusStopsQueue === 'object') {
      state.waterbusStopsQueue = parsed.waterbusStopsQueue;
    }
    if (Array.isArray(parsed.sisterCities)) {
      state.sisterCities = parsed.sisterCities;
    }
    if (typeof parsed.brochuresDistributed === 'number') {
      state.brochuresDistributed = Math.max(0, Math.round(parsed.brochuresDistributed));
    }
    if (typeof parsed.weddingPostcardCount === 'number') {
      state.weddingPostcardCount = Math.max(0, Math.round(parsed.weddingPostcardCount));
    }
    if (typeof parsed.weddingActiveDays === 'number') {
      state.weddingActiveDays = Math.max(0, Math.round(parsed.weddingActiveDays));
    }
    if (typeof parsed.fireworksTonight === 'boolean') {
      state.fireworksTonight = parsed.fireworksTonight;
    }
    if (typeof parsed.nightHeliActiveDays === 'number') {
      state.nightHeliActiveDays = Math.max(0, Math.round(parsed.nightHeliActiveDays));
    }
    if (typeof parsed.fireworksHeliActiveDays === 'number') {
      state.fireworksHeliActiveDays = Math.max(0, Math.round(parsed.fireworksHeliActiveDays));
    }
    if (Array.isArray(parsed.album)) {
      state.album = parsed.album;
    }
    if (parsed.trackedCitizen) {
      state.trackedCitizen = parsed.trackedCitizen;
    }
    if (parsed.trackedStudent) {
      state.trackedStudent = parsed.trackedStudent;
    }
    if (typeof parsed.negativeFundsDays === 'number') {
      state.negativeFundsDays = Math.max(0, Math.round(parsed.negativeFundsDays));
    }
    if (parsed.challengeResult !== undefined) {
      state.challengeResult = parsed.challengeResult ?? null;
    }

    for (const item of parsed.tiles) {
      if (!item || typeof item.x !== 'number' || typeof item.z !== 'number') continue;
      if (!Number.isInteger(item.x) || !Number.isInteger(item.z)) continue;
      const { x, z } = item;
      if (x < 0 || x >= GRID_SIZE || z < 0 || z >= GRID_SIZE) continue;
      const tile = state.grid[z][x];

      if (typeof item.th === 'number' && Number.isFinite(item.th)) {
        tile.terrainHeight = Math.max(-1.8, Math.min(5.2, Number(item.th.toFixed(2))));
      }
      if (typeof item.td === 'number' && Number.isFinite(item.td)) {
        tile.treeDensity = Math.max(0, Math.min(2, Math.round(item.td)));
      }
      const struct: StructureType = item.st && VALID_STRUCTURES.has(item.st) ? item.st : 'none';
      const rawZone: ZoneType | null = item.zn && VALID_ZONES.has(item.zn) ? item.zn : null;
      tile.structure = struct;
      tile.zone =
        struct === 'none' || struct === 'residential' || struct === 'commercial' || struct === 'industrial'
          ? struct === 'none'
            ? rawZone
            : (struct as ZoneType)
          : null;

      if (struct === 'none' || struct === 'road') {
        tile.level = 0;
      } else {
        tile.level = item.lv === 1 || item.lv === 2 || item.lv === 3 ? item.lv : 1;
      }

      if (typeof item.va === 'number' && Number.isFinite(item.va)) {
        tile.variant = Math.abs(Math.round(item.va)) % 4;
      }
      tile.elevatedRoad =
        (item.el === 1 || item.el === 2) && (struct === 'none' || struct === 'road')
          ? {
              elevation: item.el,
              mask: 0,
              neighborHeights: [-1, -1, -1, -1],
              trafficLoad: 0,
              congested: false,
              connectedToPowerGrid: false,
              connectedToWaterGrid: false,
            }
          : null;
      tile.hasRail =
        (item.rl === 1 && (struct === 'none' || struct === 'road' || struct === 'train_station' || struct === 'interchange_station')) ||
        struct === 'train_station' ||
        struct === 'interchange_station';
      tile.hasWaterPipe = item.wp === 1;
      tile.hasPowerCable = item.pc === 1;
      tile.hasCanal = item.cn === 1;
      tile.hasSubwayTunnel =
        item.sb === 1 || struct === 'subway_station' || struct === 'interchange_station';
      tile.isBridgeLightUp = item.lu === 1;
      tile.ruined = item.ru === 1 && struct !== 'none' && struct !== 'road';
      tile.unservicedDays =
        typeof item.ud === 'number' && Number.isFinite(item.ud) ? Math.max(0, Math.round(item.ud)) : 0;
      tile.upgradeProgress =
        typeof item.up === 'number' && Number.isFinite(item.up) ? Math.max(0, Math.min(99, item.up)) : 0;
      if (Array.isArray(item.mg) && item.mg.length === 5) {
        tile.merged = {
          originX: item.mg[0],
          originZ: item.mg[1],
          spanX: item.mg[2] === 2 ? 2 : 1,
          spanZ: item.mg[3] === 2 ? 2 : 1,
          role: item.mg[4] === 1 ? 'origin' : 'part',
        };
      }
    }

    const bestPop = Math.max(getBestPopulationRecord(), finiteOr(parsed.bestPopulation, 0));
    applyDefault12FieldsToCity(state, bestPop);

    recomputeCityNetworksAndMetrics(state);
    updateTrafficAndRoutes(state);
    recomputeCityNetworksAndMetrics(state);
    state.revision += 1;
    state.terrainRevision += 1;

    const savedAt =
      typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : Date.now();
    return {
      state,
      summary: {
        cityName: state.cityName,
        day: state.day,
        population: state.metrics.population,
        funds: state.funds,
        savedAt,
        gameMode: state.gameMode,
      },
    };
  } catch {
    return null;
  }
}

function readSummaryFromRaw(raw: string): SavedCitySummary | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SerializedCityPayload>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.tiles)) return null;
    if (
      typeof parsed.savedPopulation === 'number' &&
      Number.isFinite(parsed.savedPopulation) &&
      typeof parsed.day === 'number' &&
      Number.isFinite(parsed.day) &&
      typeof parsed.funds === 'number' &&
      Number.isFinite(parsed.funds)
    ) {
      return {
        cityName:
          typeof parsed.cityName === 'string' && parsed.cityName.trim().length > 0
            ? parsed.cityName.trim().slice(0, 24)
            : 'アオゾラ市',
        day: Math.max(1, Math.floor(parsed.day)),
        population: Math.max(0, Math.round(parsed.savedPopulation)),
        funds: Math.round(parsed.funds),
        savedAt:
          typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : Date.now(),
        gameMode: parsed.gameMode === 'challenge' ? 'challenge' : 'endless',
      };
    }
    const decoded = deserializeCityState(raw);
    return decoded ? decoded.summary : null;
  } catch {
    return null;
  }
}

/**
 * Atomic staging-then-swap autosave (§12.9) maintaining primary + backup snapshots and persistent bestPopulation.
 */
export function saveAutoSave(state: CityState): SavedCitySummary | null {
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const savedAt = Date.now();
    saveBestPopulationRecord(Math.max(state.bestPopulation ?? 0, state.metrics?.population ?? 0));
    const raw = serializeCityState(state, savedAt);
    // 1. Write to staging key and verify JSON validity before swapping
    ls.setItem(AUTOSAVE_STAGE_KEY, raw);
    const staged = ls.getItem(AUTOSAVE_STAGE_KEY);
    if (!staged || !readSummaryFromRaw(staged)) {
      return null;
    }
    // 2. Preserve prior primary as backup if valid
    const prevPrimary = ls.getItem(AUTOSAVE_STORAGE_KEY);
    if (prevPrimary && readSummaryFromRaw(prevPrimary)) {
      ls.setItem(AUTOSAVE_BACKUP_KEY, prevPrimary);
    }
    // 3. Swap staged payload into primary and backup
    ls.setItem(AUTOSAVE_STORAGE_KEY, staged);
    if (!ls.getItem(AUTOSAVE_BACKUP_KEY)) {
      ls.setItem(AUTOSAVE_BACKUP_KEY, staged);
    }
    ls.removeItem(AUTOSAVE_STAGE_KEY);
    return {
      cityName: state.cityName,
      day: Math.max(1, Math.floor(finiteOr(state.day, 1))),
      population: Math.max(0, Math.round(finiteOr(state.metrics?.population, 0))),
      funds: Math.round(finiteOr(state.funds, 50000)),
      savedAt,
      gameMode: state.gameMode,
    };
  } catch {
    return null;
  }
}

export function loadAutoSave(): {
  state: CityState;
  summary: SavedCitySummary;
  recoveredFromBackup?: boolean;
} | null {
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const raw = ls.getItem(AUTOSAVE_STORAGE_KEY);
    if (raw) {
      const decoded = deserializeCityState(raw);
      if (decoded) {
        return { ...decoded, recoveredFromBackup: false };
      }
    }

    // Primary is missing or corrupted -> recover from backup or staging snapshot
    const backupRaw = ls.getItem(AUTOSAVE_BACKUP_KEY) ?? ls.getItem(AUTOSAVE_STAGE_KEY);
    if (backupRaw) {
      const recovered = deserializeCityState(backupRaw);
      if (recovered) {
        try {
          ls.setItem(AUTOSAVE_STORAGE_KEY, backupRaw);
        } catch {
          // Ignore write errors during recovery
        }
        return { ...recovered, recoveredFromBackup: Boolean(raw) };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function getAutoSaveSummary(): SavedCitySummary | null {
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const raw = ls.getItem(AUTOSAVE_STORAGE_KEY);
    if (raw) {
      const s = readSummaryFromRaw(raw);
      if (s) return s;
    }
    const bak = ls.getItem(AUTOSAVE_BACKUP_KEY);
    if (bak) return readSummaryFromRaw(bak);
    return null;
  } catch {
    return null;
  }
}

export function preserveExistingAutoSaveBeforeNewGame(): SavedCitySummary | null {
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const existingRaw = ls.getItem(AUTOSAVE_STORAGE_KEY);
    if (!existingRaw) return null;
    const summary = readSummaryFromRaw(existingRaw);
    if (!summary) return null;
    ls.setItem(PROTECTED_SAVE_KEY, existingRaw);
    return summary;
  } catch {
    return null;
  }
}

export function getProtectedSaveSummary(): SavedCitySummary | null {
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const raw = ls.getItem(PROTECTED_SAVE_KEY);
    if (!raw) return null;
    return readSummaryFromRaw(raw);
  } catch {
    return null;
  }
}

export function loadProtectedSave(): { state: CityState; summary: SavedCitySummary } | null {
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const raw = ls.getItem(PROTECTED_SAVE_KEY);
    if (!raw) return null;
    return deserializeCityState(raw);
  } catch {
    return null;
  }
}

function readSlotMap(ls: Storage): Record<string, string> {
  try {
    const raw = ls.getItem(SAVE_SLOTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function listManualSaveSlots(): ManualSaveSlotInfo[] {
  const ls = getLocalStorageSafe();
  const slotMap = ls ? readSlotMap(ls) : {};
  const result: ManualSaveSlotInfo[] = [];
  for (let i = 1; i <= MAX_MANUAL_SLOTS; i++) {
    const raw = slotMap[String(i)];
    const summary = raw ? readSummaryFromRaw(raw) : null;
    result.push({ slotIndex: i, summary });
  }
  return result;
}

export function findFirstEmptyManualSlot(): number | null {
  const slots = listManualSaveSlots();
  const empty = slots.find((s) => s.summary === null);
  return empty ? empty.slotIndex : null;
}

export function saveToManualSlot(
  state: CityState,
  slotIndex: number,
  options: { allowOverwrite?: boolean } = {},
): { saved: boolean; needsOverwriteConfirm?: boolean; existingSummary?: SavedCitySummary; summary?: SavedCitySummary } {
  if (slotIndex < 1 || slotIndex > MAX_MANUAL_SLOTS) {
    return { saved: false };
  }
  const ls = getLocalStorageSafe();
  if (!ls) return { saved: false };
  try {
    const slotMap = readSlotMap(ls);
    const existingRaw = slotMap[String(slotIndex)];
    if (existingRaw && !options.allowOverwrite) {
      const existingSummary = readSummaryFromRaw(existingRaw);
      if (existingSummary) {
        return { saved: false, needsOverwriteConfirm: true, existingSummary };
      }
    }
    const savedAt = Date.now();
    saveBestPopulationRecord(Math.max(state.bestPopulation ?? 0, state.metrics?.population ?? 0));
    slotMap[String(slotIndex)] = serializeCityState(state, savedAt);
    ls.setItem(SAVE_SLOTS_KEY, JSON.stringify(slotMap));
    return {
      saved: true,
      summary: {
        cityName: state.cityName,
        day: Math.max(1, Math.floor(finiteOr(state.day, 1))),
        population: Math.max(0, Math.round(finiteOr(state.metrics?.population, 0))),
        funds: Math.round(finiteOr(state.funds, 50000)),
        savedAt,
        gameMode: state.gameMode,
      },
    };
  } catch {
    return { saved: false };
  }
}

export function loadFromManualSlot(slotIndex: number): { state: CityState; summary: SavedCitySummary } | null {
  if (slotIndex < 1 || slotIndex > MAX_MANUAL_SLOTS) return null;
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const slotMap = readSlotMap(ls);
    const raw = slotMap[String(slotIndex)];
    if (!raw) return null;
    return deserializeCityState(raw);
  } catch {
    return null;
  }
}

export function deleteManualSlot(slotIndex: number): boolean {
  if (slotIndex < 1 || slotIndex > MAX_MANUAL_SLOTS) return false;
  const ls = getLocalStorageSafe();
  if (!ls) return false;
  try {
    const slotMap = readSlotMap(ls);
    if (!(String(slotIndex) in slotMap)) return false;
    delete slotMap[String(slotIndex)];
    ls.setItem(SAVE_SLOTS_KEY, JSON.stringify(slotMap));
    return true;
  } catch {
    return false;
  }
}

export function clearAutoSave(): void {
  const ls = getLocalStorageSafe();
  if (!ls) return;
  try {
    ls.removeItem(AUTOSAVE_STORAGE_KEY);
    ls.removeItem(AUTOSAVE_BACKUP_KEY);
    ls.removeItem(AUTOSAVE_STAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function resetCityPreservingBestPop(currentPopulation = 0): number {
  const preserved = saveBestPopulationRecord(currentPopulation);
  clearAutoSave();
  return preserved;
}

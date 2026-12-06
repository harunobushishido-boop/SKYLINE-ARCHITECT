import {
  DEFAULT_ORDINANCES,
  DEFAULT_TAX_RATES,
  createInitialCityState,
  recomputeCityNetworksAndMetrics,
  updateTrafficAndRoutes,
} from './engine';
import {
  CityOrdinances,
  CityState,
  GRID_SIZE,
  SECTOR_COUNT,
  StructureType,
  TaxRates,
  ZoneType,
} from './types';

export const AUTOSAVE_STORAGE_KEY = 'skyline_architect_autosave_v1';

export interface SavedCitySummary {
  cityName: string;
  day: number;
  population: number;
  funds: number;
  savedAt: number;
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
  wp?: 1;
  pc?: 1;
  ru?: 1;
  ud?: number;
  up?: number;
}

interface SerializedCityPayload {
  v: 1;
  savedAt: number;
  cityName: string;
  day: number;
  hour: number;
  funds: number;
  unlockedSectors: boolean[][];
  taxRates: TaxRates;
  ordinances: CityOrdinances;
  loanBalance: number;
  achievedMilestones: number[];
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

const VALID_ZONES = new Set<ZoneType>(['residential', 'commercial', 'industrial']);

export function serializeCityState(state: CityState, savedAt = Date.now()): string {
  const tiles: CompactSavedTile[] = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const t = state.grid[z][x];
      const entry: CompactSavedTile = {
        x,
        z,
        th: Number(t.terrainHeight.toFixed(2)),
        td: t.treeDensity,
      };
      if (t.zone) entry.zn = t.zone;
      if (t.structure !== 'none') entry.st = t.structure;
      if (t.level > 0) entry.lv = t.level;
      if (t.variant !== (x * 7 + z * 13) % 4) entry.va = t.variant;
      if (t.elevatedRoad) entry.el = t.elevatedRoad.elevation;
      if (t.hasWaterPipe) entry.wp = 1;
      if (t.hasPowerCable) entry.pc = 1;
      if (t.ruined) entry.ru = 1;
      if (t.unservicedDays > 0) entry.ud = t.unservicedDays;
      if (t.upgradeProgress > 0) entry.up = Math.round(t.upgradeProgress);
      tiles.push(entry);
    }
  }

  const payload: SerializedCityPayload = {
    v: 1,
    savedAt,
    cityName: state.cityName,
    day: state.day,
    hour: state.hour,
    funds: Math.round(state.funds),
    unlockedSectors: state.unlockedSectors,
    taxRates: state.taxRates ?? { ...DEFAULT_TAX_RATES },
    ordinances: state.ordinances ?? { ...DEFAULT_ORDINANCES },
    loanBalance: state.loanBalance ?? 0,
    achievedMilestones: state.achievedMilestones ?? [],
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
    const state = createInitialCityState(cityName);
    state.day = typeof parsed.day === 'number' && parsed.day >= 1 ? Math.floor(parsed.day) : 1;
    state.hour = typeof parsed.hour === 'number' ? ((Math.floor(parsed.hour) % 24) + 24) % 24 : 8;
    state.funds = typeof parsed.funds === 'number' && Number.isFinite(parsed.funds) ? Math.round(parsed.funds) : state.funds;

    if (
      Array.isArray(parsed.unlockedSectors) &&
      parsed.unlockedSectors.length === SECTOR_COUNT &&
      parsed.unlockedSectors.every((r) => Array.isArray(r) && r.length === SECTOR_COUNT)
    ) {
      state.unlockedSectors = parsed.unlockedSectors.map((r) => r.map((v) => Boolean(v)));
      state.unlockedSectors[1][1] = true;
    }

    if (parsed.taxRates) {
      const clampTax = (v: unknown) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.max(5, Math.min(18, Math.round(v))) : 9;
      state.taxRates = {
        residential: clampTax(parsed.taxRates.residential),
        commercial: clampTax(parsed.taxRates.commercial),
        industrial: clampTax(parsed.taxRates.industrial),
      };
    }

    if (parsed.ordinances) {
      state.ordinances = {
        freeTransit: Boolean(parsed.ordinances.freeTransit),
        ecoConservation: Boolean(parsed.ordinances.ecoConservation),
        beautification: Boolean(parsed.ordinances.beautification),
      };
    }

    if (typeof parsed.loanBalance === 'number' && parsed.loanBalance >= 0) {
      state.loanBalance = Math.min(30000, Math.round(parsed.loanBalance));
    }

    if (Array.isArray(parsed.achievedMilestones)) {
      state.achievedMilestones = parsed.achievedMilestones.filter((m) => typeof m === 'number');
    }

    for (const item of parsed.tiles) {
      if (!item || typeof item.x !== 'number' || typeof item.z !== 'number') continue;
      const { x, z } = item;
      if (x < 0 || x >= GRID_SIZE || z < 0 || z >= GRID_SIZE) continue;
      const tile = state.grid[z][x];

      if (typeof item.th === 'number' && Number.isFinite(item.th)) {
        tile.terrainHeight = Math.max(-1.8, Math.min(5.2, item.th));
      }
      if (typeof item.td === 'number' && Number.isFinite(item.td)) {
        tile.treeDensity = Math.max(0, Math.min(2, Math.round(item.td)));
      }
      tile.zone = item.zn && VALID_ZONES.has(item.zn) ? item.zn : null;
      tile.structure = item.st && VALID_STRUCTURES.has(item.st) ? item.st : 'none';
      tile.level = item.lv === 1 || item.lv === 2 || item.lv === 3 ? item.lv : 0;
      if (typeof item.va === 'number') {
        tile.variant = Math.abs(Math.round(item.va)) % 4;
      }
      tile.elevatedRoad =
        item.el === 1 || item.el === 2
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
      tile.hasWaterPipe = item.wp === 1;
      tile.hasPowerCable = item.pc === 1;
      tile.ruined = item.ru === 1;
      tile.unservicedDays = typeof item.ud === 'number' ? Math.max(0, Math.round(item.ud)) : 0;
      tile.upgradeProgress = typeof item.up === 'number' ? Math.max(0, Math.min(99, item.up)) : 0;
    }

    recomputeCityNetworksAndMetrics(state);
    updateTrafficAndRoutes(state);
    recomputeCityNetworksAndMetrics(state);
    state.revision += 1;
    state.terrainRevision += 1;

    const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now();
    return {
      state,
      summary: {
        cityName: state.cityName,
        day: state.day,
        population: state.metrics.population,
        funds: state.funds,
        savedAt,
      },
    };
  } catch {
    return null;
  }
}

export function saveAutoSave(state: CityState): SavedCitySummary | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const savedAt = Date.now();
    const raw = serializeCityState(state, savedAt);
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, raw);
    return {
      cityName: state.cityName,
      day: state.day,
      population: state.metrics.population,
      funds: state.funds,
      savedAt,
    };
  } catch {
    return null;
  }
}

export function loadAutoSave(): { state: CityState; summary: SavedCitySummary } | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    return deserializeCityState(raw);
  } catch {
    return null;
  }
}

export function getAutoSaveSummary(): SavedCitySummary | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    const decoded = deserializeCityState(raw);
    return decoded ? decoded.summary : null;
  } catch {
    return null;
  }
}

export function clearAutoSave(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

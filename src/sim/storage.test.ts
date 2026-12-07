import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyToolOnTiles,
  createInitialCityState,
  mergeBuildingsAt,
} from './engine';
import {
  AUTOSAVE_BACKUP_KEY,
  AUTOSAVE_STORAGE_KEY,
  clearAutoSave,
  getBestPopulationRecord,
  loadAutoSave,
  resetCityPreservingBestPop,
  saveAutoSave,
  saveBestPopulationRecord,
} from './storage';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

test('storage persists §12 fields + horizontal merges, recovers from primary corruption via backup, and preserves bestPopulation on reset', () => {
  installMemoryStorage();
  clearAutoSave();

  const city = createInitialCityState('永続化シティ', { gameMode: 'challenge', seed: 777 });
  city.funds = 90000;
  applyToolOnTiles(city, 'road', [
    { x: 14, z: 18 },
    { x: 15, z: 18 },
    { x: 16, z: 18 },
  ], 0, true);
  applyToolOnTiles(city, 'hospital', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'hospital', [{ x: 15, z: 17 }]);
  mergeBuildingsAt(city, 14, 17, 15, 17);
  applyToolOnTiles(city, 'subway_station', [{ x: 16, z: 17 }]);
  city.bestPopulation = 1234;
  saveBestPopulationRecord(1234);

  const saved1 = saveAutoSave(city);
  assert.ok(saved1 !== null);
  // Save twice so backup holds a verified snapshot too
  city.day = 5;
  saveAutoSave(city);

  // Corrupt primary autosave key
  globalThis.localStorage.setItem(AUTOSAVE_STORAGE_KEY, '{corrupted json');
  assert.ok(globalThis.localStorage.getItem(AUTOSAVE_BACKUP_KEY));

  const recovered = loadAutoSave();
  assert.ok(recovered !== null);
  assert.equal(recovered?.recoveredFromBackup, true);
  assert.equal(recovered?.state.cityName, '永続化シティ');
  assert.equal(recovered?.state.gameMode, 'challenge');
  assert.equal(recovered?.state.grid[17][14].merged?.spanX, 2);
  assert.equal(recovered?.state.grid[17][16].structure, 'subway_station');

  // Reset city preserves bestPopulation record
  const preserved = resetCityPreservingBestPop(recovered!.state.bestPopulation);
  assert.equal(preserved, 1234);
  assert.equal(getBestPopulationRecord(), 1234);
  assert.equal(loadAutoSave(), null);
});

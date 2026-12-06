import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyToolOnTiles,
  computeLinePath,
  createInitialCityState,
  setCityTaxRate,
  stepSimulationDay,
  takeCityLoan,
  toggleCityOrdinance,
  upgradeFacilityAt,
} from './engine';
import { deserializeCityState, serializeCityState } from './storage';

test('serializeCityState and deserializeCityState round-trip preserves full city state and derived networks', () => {
  const city = createInitialCityState('ミライ市');
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 20, z: 18 }), 0, true);
  applyToolOnTiles(city, 'road', [{ x: 16, z: 17 }], 1, true);
  applyToolOnTiles(city, 'solar_plant', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'sewage_plant', [{ x: 14, z: 19 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 16, z: 19 }]);
  applyToolOnTiles(city, 'hospital', [{ x: 15, z: 17 }]);
  applyToolOnTiles(city, 'bus_depot', [{ x: 15, z: 19 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 18, z: 17 }]);
  applyToolOnTiles(city, 'terrain_raise', [{ x: 21, z: 21 }]);
  applyToolOnTiles(city, 'expand_area', [{ x: 5, z: 18 }]);

  upgradeFacilityAt(city, 13, 17);
  upgradeFacilityAt(city, 16, 19);

  setCityTaxRate(city, 'residential', 12);
  toggleCityOrdinance(city, 'freeTransit');
  takeCityLoan(city);

  for (let i = 0; i < 6; i++) stepSimulationDay(city);

  const raw = serializeCityState(city, 1700000000000);
  const restored = deserializeCityState(raw);
  assert.ok(restored !== null);
  assert.equal(restored.summary.cityName, 'ミライ市');
  assert.equal(restored.summary.day, city.day);
  assert.equal(restored.summary.funds, Math.round(city.funds));
  assert.equal(restored.state.unlockedSectors[1][0], true);
  assert.equal(restored.state.taxRates.residential, 12);
  assert.equal(restored.state.ordinances.freeTransit, true);
  assert.equal(restored.state.loanBalance, 10000);
  assert.equal(restored.state.grid[17][16].elevatedRoad?.elevation, 1);
  assert.equal(restored.state.grid[17][13].structure, 'solar_plant');
  assert.equal(restored.state.grid[17][13].level, 2);
  assert.equal(restored.state.grid[19][14].structure, 'sewage_plant');
  assert.equal(restored.state.grid[19][16].structure, 'garbage_dump');
  assert.equal(restored.state.grid[19][16].level, 2);
  assert.equal(restored.state.grid[19][15].structure, 'bus_depot');
  assert.equal(restored.state.grid[17][18].hasPower, true);
  assert.equal(restored.state.grid[17][18].hasWater, true);
  assert.ok(restored.state.grid[18][16].roadMask > 0);
  assert.ok(restored.state.grid[21][21].terrainHeight > 0.5);
});

test('deserializeCityState safely returns null for corrupted or incompatible payloads', () => {
  assert.equal(deserializeCityState('not-json'), null);
  assert.equal(deserializeCityState(JSON.stringify({ v: 99, tiles: [] })), null);
  assert.equal(deserializeCityState(JSON.stringify({ v: 1 })), null);
});

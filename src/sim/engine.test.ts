import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WATER_LEVEL,
  applyToolOnTiles,
  calculateRCIDemand,
  computeLinePath,
  computeRoadMask,
  createInitialCityState,
  createTitleShowcaseState,
  getTileInspectorInfo,
  isTileUnlocked,
  stepSimulationDay,
} from './engine';
import { GRID_SIZE, INITIAL_FUNDS } from './types';

test('initial state starts with $50,000 funds, 36x36 grid, and center sector unlocked', () => {
  const city = createInitialCityState();
  assert.equal(city.funds, INITIAL_FUNDS);
  assert.equal(city.grid.length, GRID_SIZE);
  assert.equal(city.grid[0].length, GRID_SIZE);
  assert.equal(city.metrics.population, 0);
  assert.equal(isTileUnlocked(city, 18, 18), true);
  assert.equal(isTileUnlocked(city, 5, 18), false);
});

test('road auto-connection bitmask detects straight, corner, T, and 4-way', () => {
  const city = createInitialCityState();
  // Crossroad at (16,16): N(16,15), E(17,16), S(16,17), W(15,16)
  applyToolOnTiles(city, 'road', [
    { x: 16, z: 16 },
    { x: 16, z: 15 },
    { x: 17, z: 16 },
    { x: 16, z: 17 },
    { x: 15, z: 16 },
  ]);
  assert.equal(computeRoadMask(city.grid, 16, 16), 1 | 2 | 4 | 8);
  assert.equal(computeRoadMask(city.grid, 16, 15), 4);

  applyToolOnTiles(city, 'road', computeLinePath({ x: 18, z: 20 }, { x: 20, z: 20 }));
  assert.equal(computeRoadMask(city.grid, 19, 20), 2 | 8);
});

test('water pipes and power cables inside roads deliver utilities and prevent ruin', () => {
  const city = createInitialCityState();
  // Build bare road first (without embedded conduits)
  const roadPath = computeLinePath({ x: 13, z: 16 }, { x: 20, z: 16 });
  applyToolOnTiles(city, 'road', roadPath, 0, false);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 13, z: 15 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 19, z: 15 }]);

  // Bare road has no power cable yet -> house lacks power
  for (let i = 0; i < 4; i++) stepSimulationDay(city);
  assert.equal(city.grid[15][19].structure, 'residential');
  assert.equal(city.grid[15][19].hasPower, false);

  // Lay power cable inside the existing road -> power immediately reaches the house!
  applyToolOnTiles(city, 'power_cable', roadPath);
  stepSimulationDay(city);
  assert.equal(city.grid[15][19].hasPower, true);
  assert.equal(city.grid[15][19].hasWater, false);

  // Without water for 6+ days -> ruined
  for (let i = 0; i < 7; i++) stepSimulationDay(city);
  assert.equal(city.grid[15][19].ruined, true);

  // Add water tower + lay water pipes inside the road -> restores on next day
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 15 }]);
  applyToolOnTiles(city, 'water_pipe', roadPath);
  stepSimulationDay(city);
  assert.equal(city.grid[15][19].hasWater, true);
  assert.equal(city.grid[15][19].ruined, false);
});

test('parks boost land value while industry creates pollution penalty', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 12, z: 18 }, { x: 23, z: 18 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 12, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 13, z: 17 }]);

  applyToolOnTiles(city, 'park_small', [{ x: 17, z: 17 }]);
  applyToolOnTiles(city, 'zone_industrial', [{ x: 22, z: 17 }]);
  for (let i = 0; i < 4; i++) stepSimulationDay(city);

  const nearParkValue = city.grid[17][18].landValue;
  const nearIndustryValue = city.grid[17][21].landValue;
  assert.ok(nearParkValue > nearIndustryValue, `expected park neighbor (${nearParkValue}) > industry neighbor (${nearIndustryValue})`);
  assert.ok(city.grid[17][21].pollution > 0);
});

test('serviced residential building levels up L1 -> L2 -> L3 with park & civic support', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 21, z: 18 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'fountain_plaza', [{ x: 16, z: 17 }]);
  applyToolOnTiles(city, 'police_station', [{ x: 18, z: 17 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 17, z: 17 }]);

  for (let i = 0; i < 20; i++) stepSimulationDay(city);

  const tile = city.grid[17][17];
  assert.equal(tile.structure, 'residential');
  assert.equal(tile.level, 3);
  assert.ok(tile.occupants >= 70);
});

test('traffic flows from residential to commercial/industrial and bulldoze refunds partially', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 12, z: 20 }, { x: 22, z: 20 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 12, z: 19 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 13, z: 19 }]);
  applyToolOnTiles(city, 'zone_residential', [
    { x: 14, z: 19 },
    { x: 15, z: 19 },
    { x: 14, z: 21 },
  ]);
  applyToolOnTiles(city, 'zone_commercial', [{ x: 20, z: 19 }]);
  applyToolOnTiles(city, 'zone_industrial', [{ x: 21, z: 19 }]);

  for (let i = 0; i < 8; i++) stepSimulationDay(city);

  assert.ok(city.activeCarRoutes.length > 0);
  assert.ok(city.grid[20][17].trafficLoad > 0);

  const info = getTileInspectorInfo(city, 20, 19);
  assert.ok(info !== null);
  assert.equal(info?.categoryLabel, '商業区画');
  assert.equal(city.grid[20][17].hasWaterPipe, true);

  const fundsBefore = city.funds;
  const res = applyToolOnTiles(city, 'bulldoze', [{ x: 20, z: 19 }]);
  assert.equal(res.applied, true);
  assert.ok(city.funds > fundsBefore);
});

test('RCI demand responds dynamically to population and jobs', () => {
  const highJobs = calculateRCIDemand(10, 40, 40, 80);
  assert.ok(highJobs.residential > 40);

  const highPop = calculateRCIDemand(120, 5, 5, 80);
  assert.ok(highPop.commercial > 40);
  assert.ok(highPop.industrial > 30);
});

test('elevated roads (+5m ramps & +10m overpasses) cross over ground roads and route traffic', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 17, z: 13 }, { x: 17, z: 21 }), 0, true);
  applyToolOnTiles(city, 'road', [{ x: 15, z: 17 }], 0, true);
  applyToolOnTiles(city, 'road', [{ x: 16, z: 17 }], 1, true);
  applyToolOnTiles(city, 'road', [{ x: 17, z: 17 }], 2, true);
  applyToolOnTiles(city, 'road', [{ x: 18, z: 17 }], 1, true);
  applyToolOnTiles(city, 'road', [{ x: 19, z: 17 }], 0, true);

  const crossTile = city.grid[17][17];
  assert.equal(crossTile.structure, 'road');
  assert.equal(crossTile.elevatedRoad?.elevation, 2);

  applyToolOnTiles(city, 'wind_turbine', [{ x: 15, z: 16 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 15, z: 18 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'zone_commercial', [{ x: 20, z: 17 }]);

  for (let i = 0; i < 6; i++) stepSimulationDay(city);
  assert.equal(city.grid[17][20].hasPower, true);
  assert.equal(city.grid[17][20].hasWater, true);
  assert.ok(city.activeCarRoutes.some((r) => r.path.some((p) => p.x === 17 && p.z === 17 && p.elevation === 2)));

  applyToolOnTiles(city, 'bulldoze', [{ x: 17, z: 17 }]);
  assert.equal(city.grid[17][17].elevatedRoad, null);
  assert.equal(city.grid[17][17].structure, 'road');
});

test('town expansion unlocks adjacent sectors and elevated bridges cross rivers while ground roads cannot', () => {
  const city = createInitialCityState();
  // Building in locked West sector (0,1) is blocked before expansion
  const blocked = applyToolOnTiles(city, 'road', [{ x: 8, z: 18 }], 0);
  assert.equal(blocked.applied, false);

  // Expand into West sector (0,1) containing the river
  const exp = applyToolOnTiles(city, 'expand_area', [{ x: 8, z: 18 }]);
  assert.equal(exp.applied, true);
  assert.equal(isTileUnlocked(city, 8, 18), true);

  // Find a river tile inside sector (0,1)
  let riverX = -1;
  for (let x = 0; x < 12; x++) {
    if (city.grid[18][x].terrainHeight <= WATER_LEVEL) {
      riverX = x;
      break;
    }
  }
  assert.ok(riverX >= 0, 'expected river valley in west sector');

  // Ground road on water fails, while +10m elevated bridge succeeds!
  const groundOnWater = applyToolOnTiles(city, 'road', [{ x: riverX, z: 18 }], 0);
  assert.equal(groundOnWater.applied, false);
  const bridgeOnWater = applyToolOnTiles(city, 'road', [{ x: riverX, z: 18 }], 2, true);
  assert.equal(bridgeOnWater.applied, true);
  assert.equal(city.grid[18][riverX].elevatedRoad?.elevation, 2);

  // Terrain sculpting raises & lowers unlocked tiles
  const h0 = city.grid[15][15].terrainHeight;
  const raised = applyToolOnTiles(city, 'terrain_raise', [{ x: 15, z: 15 }]);
  assert.equal(raised.applied, true);
  assert.ok(city.grid[15][15].terrainHeight > h0);
});

test('showcase town exhibits real central avenue congestion for queued traffic visualization', () => {
  const showcase = createTitleShowcaseState();
  assert.ok(showcase.activeCarRoutes.length >= 6);
  assert.ok(showcase.metrics.congestedRoads > 0, 'expected central avenue congestion in showcase town');
});

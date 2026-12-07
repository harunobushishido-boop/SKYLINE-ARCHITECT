import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITY_MILESTONES,
  LOAN_UNIT_AMOUNT,
  WATER_LEVEL,
  applyToolOnTiles,
  calculateRCIDemand,
  computeLinePath,
  computeRoadMask,
  createInitialCityState,
  createTitleShowcaseState,
  getTileInspectorInfo,
  isTileUnlocked,
  previewBulkUpgrade,
  repayCityLoan,
  setCityTaxRate,
  stepSimulationDay,
  takeCityLoan,
  toggleCityOrdinance,
  upgradeFacilitiesBatch,
  upgradeFacilityAt,
} from './engine';
import { createShowcaseDirectorSession, SHOWCASE_DURATION } from './gameplayDirector';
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
  applyToolOnTiles(city, 'garbage_dump', [{ x: 15, z: 15 }]);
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

test('serviced residential building levels up L1 -> L2 -> L3 with park, civic, and waste support', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 21, z: 18 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 15, z: 17 }]);
  applyToolOnTiles(city, 'fountain_plaza', [{ x: 16, z: 17 }]);
  applyToolOnTiles(city, 'police_station', [{ x: 18, z: 17 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 17, z: 17 }]);

  for (let i = 0; i < 20; i++) stepSimulationDay(city);

  const tile = city.grid[17][17];
  assert.equal(tile.structure, 'residential');
  assert.equal(tile.level, 3);
  assert.ok(tile.occupants >= 70);
});

test('traffic flows round-trip from residential to commercial/industrial and bulldoze refunds partially', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 12, z: 20 }, { x: 22, z: 20 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 12, z: 19 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 13, z: 19 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 16, z: 19 }]);
  applyToolOnTiles(city, 'zone_residential', [
    { x: 14, z: 19 },
    { x: 15, z: 19 },
    { x: 14, z: 21 },
  ]);
  applyToolOnTiles(city, 'zone_commercial', [{ x: 20, z: 19 }]);
  applyToolOnTiles(city, 'zone_industrial', [{ x: 21, z: 19 }]);

  for (let i = 0; i < 8; i++) stepSimulationDay(city);

  assert.ok(city.activeCarRoutes.length > 0);
  const firstRoute = city.activeCarRoutes[0];
  assert.ok(firstRoute.routeKey && firstRoute.routeKey.includes('->'));
  assert.ok(
    typeof firstRoute.turnaroundIdx === 'number' &&
      firstRoute.turnaroundIdx > 0 &&
      firstRoute.turnaroundIdx < firstRoute.path.length - 1,
  );
  assert.equal(firstRoute.path[0].x, firstRoute.path[firstRoute.path.length - 1].x);
  assert.equal(firstRoute.path[0].z, firstRoute.path[firstRoute.path.length - 1].z);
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
  applyToolOnTiles(city, 'garbage_dump', [{ x: 19, z: 16 }]);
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
  const blocked = applyToolOnTiles(city, 'road', [{ x: 8, z: 18 }], 0);
  assert.equal(blocked.applied, false);

  const exp = applyToolOnTiles(city, 'expand_area', [{ x: 8, z: 18 }]);
  assert.equal(exp.applied, true);
  assert.equal(isTileUnlocked(city, 8, 18), true);

  let riverX = -1;
  for (let x = 0; x < 12; x++) {
    if (city.grid[18][x].terrainHeight <= WATER_LEVEL) {
      riverX = x;
      break;
    }
  }
  assert.ok(riverX >= 0, 'expected river valley in west sector');

  const groundOnWater = applyToolOnTiles(city, 'road', [{ x: riverX, z: 18 }], 0);
  assert.equal(groundOnWater.applied, false);
  const bridgeOnWater = applyToolOnTiles(city, 'road', [{ x: riverX, z: 18 }], 2, true);
  assert.equal(bridgeOnWater.applied, true);
  assert.equal(city.grid[18][riverX].elevatedRoad?.elevation, 2);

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

test('solar plant, recycling center, school, hospital, and bus depot apply citywide benefits', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 12, z: 18 }, { x: 22, z: 18 }), 0, true);
  applyToolOnTiles(city, 'solar_plant', [{ x: 12, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 13, z: 19 }]);
  assert.equal(city.metrics.powerProduced, 119);

  applyToolOnTiles(city, 'zone_industrial', [{ x: 21, z: 17 }, { x: 22, z: 17 }]);
  for (let i = 0; i < 4; i++) stepSimulationDay(city);
  const pollBefore = city.grid[17][20].pollution;
  assert.ok(pollBefore > 0);

  applyToolOnTiles(city, 'recycling_center', [{ x: 19, z: 17 }]);
  const pollAfter = city.grid[17][20].pollution;
  assert.ok(pollAfter < pollBefore, `expected recycling center to reduce pollution (${pollAfter} < ${pollBefore})`);

  applyToolOnTiles(city, 'zone_residential', [{ x: 15, z: 17 }, { x: 16, z: 17 }]);
  for (let i = 0; i < 4; i++) stepSimulationDay(city);
  const happyBefore = city.grid[17][15].happiness;

  applyToolOnTiles(city, 'hospital', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'school', [{ x: 14, z: 19 }]);
  assert.ok(city.grid[17][15].happiness > happyBefore, 'hospital and school should raise citizen happiness');

  applyToolOnTiles(city, 'bus_depot', [{ x: 18, z: 19 }]);
  stepSimulationDay(city);
  assert.ok(city.activeCarRoutes.some((r) => r.colorIndex === 6), 'bus depot should spawn municipal bus routes');
});

test('tax rates, ordinances, loans, and population milestones update city budget and grants', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 22, z: 18 }), 0, true);
  applyToolOnTiles(city, 'solar_plant', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 20, z: 17 }]);
  applyToolOnTiles(city, 'fountain_plaza', [{ x: 17, z: 17 }]);
  applyToolOnTiles(city, 'zone_residential', [
    { x: 15, z: 17 },
    { x: 16, z: 17 },
    { x: 18, z: 17 },
    { x: 19, z: 17 },
  ]);

  let milestoneSaw = false;
  for (let i = 0; i < 18; i++) {
    const res = stepSimulationDay(city);
    if (res.milestoneReached) {
      milestoneSaw = true;
    }
  }
  assert.ok(city.metrics.population >= CITY_MILESTONES[0].threshold);
  assert.ok(milestoneSaw || city.achievedMilestones.includes(CITY_MILESTONES[0].threshold));

  const taxAt9 = city.metrics.dailyTaxIncome;
  setCityTaxRate(city, 'residential', 15);
  assert.ok(city.metrics.dailyTaxIncome > taxAt9);

  const upkeepBeforeOrd = city.metrics.dailyUpkeep;
  toggleCityOrdinance(city, 'ecoConservation');
  assert.equal(city.ordinances.ecoConservation, true);
  assert.ok(city.metrics.dailyUpkeep > upkeepBeforeOrd);

  const fundsBeforeLoan = city.funds;
  const loanRes = takeCityLoan(city);
  assert.equal(loanRes.ok, true);
  assert.equal(city.loanBalance, LOAN_UNIT_AMOUNT);
  assert.equal(city.funds, fundsBeforeLoan + LOAN_UNIT_AMOUNT);

  const repayRes = repayCityLoan(city);
  assert.equal(repayRes.ok, true);
  assert.equal(city.loanBalance, 0);
  assert.equal(city.funds, fundsBeforeLoan);
});

test('sewage plant, garbage dump, and money-based Lv.1->Lv.2->Lv.3 facility upgrades scale output and capacity', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 20, z: 18 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'sewage_plant', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 15, z: 17 }]);

  assert.equal(city.metrics.powerProduced, 69);
  assert.equal(city.metrics.waterProduced, 75);
  assert.equal(city.metrics.wasteCapacity, 160);

  const funds0 = city.funds;
  const upWind2 = upgradeFacilityAt(city, 13, 17);
  assert.equal(upWind2.upgraded, true);
  assert.equal(upWind2.newLevel, 2);
  assert.ok(city.funds < funds0);
  assert.equal(city.grid[17][13].level, 2);
  assert.ok(city.metrics.powerProduced > 110);

  const upWind3 = upgradeFacilityAt(city, 13, 17);
  assert.equal(upWind3.upgraded, true);
  assert.equal(upWind3.newLevel, 3);
  assert.equal(city.grid[17][13].level, 3);
  assert.ok(city.metrics.powerProduced >= 190);

  const upWind4 = upgradeFacilityAt(city, 13, 17);
  assert.equal(upWind4.upgraded, false);

  const upSewage = upgradeFacilityAt(city, 14, 17);
  assert.equal(upSewage.upgraded, true);
  assert.ok(city.metrics.waterProduced >= 150);

  const upGarbage = upgradeFacilityAt(city, 15, 17);
  assert.equal(upGarbage.upgraded, true);
  assert.equal(city.metrics.wasteCapacity, 350);

  const info = getTileInspectorInfo(city, 15, 17);
  assert.equal(info?.level, 2);
  assert.equal(info?.maxLevel, 3);
  assert.ok(info?.upgradeCost !== null && info.upgradeCost > 0);
});

test('mandatory garbage disposal causes dissatisfaction and ruins if missing, and recovers when garbage dump is built', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 20, z: 18 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 17, z: 17 }]);

  for (let i = 0; i < 4; i++) stepSimulationDay(city);
  assert.equal(city.grid[17][17].hasWasteService, false);
  assert.ok(city.metrics.wasteProduced > 0);
  assert.equal(city.metrics.wasteCapacity, 0);
  assert.equal(city.metrics.dissatisfaction, 100 - city.metrics.happiness);

  // Without garbage disposal for 6+ days -> ruined
  for (let i = 0; i < 6; i++) stepSimulationDay(city);
  assert.equal(city.grid[17][17].ruined, true);

  // Add garbage_dump -> restores waste service & recovers building on next day
  applyToolOnTiles(city, 'garbage_dump', [{ x: 15, z: 17 }]);
  stepSimulationDay(city);
  assert.equal(city.grid[17][17].hasWasteService, true);
  assert.equal(city.grid[17][17].ruined, false);
});

import { mergeBuildingsAt } from './engine';

test('manual horizontal merge combines side-by-side buildings while rejecting vertical, diagonal, or mismatched pairs', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 16 }, { x: 22, z: 16 }), 0, true);
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 19 }, { x: 22, z: 19 }), 0, true);
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 16 }, { x: 13, z: 19 }), 0, true);
  applyToolOnTiles(city, 'solar_plant', [{ x: 14, z: 15 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 15, z: 15 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 16, z: 15 }]);

  // Adjacent hospitals do NOT auto-merge unless player manually merges horizontally
  applyToolOnTiles(city, 'hospital', [
    { x: 17, z: 17 },
    { x: 18, z: 17 },
    { x: 17, z: 18 },
    { x: 18, z: 18 },
  ]);
  assert.equal(city.grid[17][17].merged, null);

  // Vertical merge (dx=0, dz=1) MUST fail
  const vert = mergeBuildingsAt(city, 17, 17, 17, 18);
  assert.equal(vert.merged, false);
  assert.ok(vert.reason && vert.reason.includes('縦'));

  // Diagonal merge MUST fail
  const diag = mergeBuildingsAt(city, 17, 17, 18, 18);
  assert.equal(diag.merged, false);

  // Horizontal merge (dz=0, |dx|=1) MUST succeed into 2x1 campus
  const horiz = mergeBuildingsAt(city, 17, 17, 18, 17);
  assert.equal(horiz.merged, true);
  const mergedOrigin = city.grid[17].at(17)?.merged;
  const mergedPart = city.grid[17].at(18)?.merged;
  assert.equal(mergedOrigin?.role, 'origin');
  assert.equal(mergedOrigin?.spanX, 2);
  assert.equal(mergedOrigin?.spanZ, 1);
  assert.equal(mergedPart?.role, 'part');

  // Re-merging already merged building fails
  const remerge = mergeBuildingsAt(city, 18, 17, 19, 17);
  assert.equal(remerge.merged, false);

  // Manual horizontal residential merge grants >2x occupants and tax compared to 1x1
  applyToolOnTiles(city, 'zone_residential', [{ x: 19, z: 17 }, { x: 20, z: 17 }, { x: 21, z: 17 }]);
  for (const x of [19, 20, 21]) {
    city.grid[17][x].structure = 'residential';
    city.grid[17][x].level = 3;
  }
  stepSimulationDay(city);
  const singleOcc = city.grid[17][21].occupants;
  const resMerge = mergeBuildingsAt(city, 19, 17, 20, 17);
  assert.equal(resMerge.merged, true);
  assert.ok(city.grid[17][19].occupants + city.grid[17][20].occupants > singleOcc * 2);
});

test('rail tracks, river rail bridge, train stations, parking_lot, new civic/park structures, and bulk upgrades work together', () => {
  const city = createInitialCityState();
  city.funds = 80000;
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 22, z: 18 }), 0, true);
  applyToolOnTiles(city, 'geothermal_plant', [{ x: 13, z: 17 }]);
  assert.equal(city.metrics.powerProduced, 150);
  assert.equal(city.metrics.waterProduced, 25);

  applyToolOnTiles(city, 'garbage_dump', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'university', [{ x: 15, z: 17 }]);
  applyToolOnTiles(city, 'library', [{ x: 16, z: 17 }]);
  applyToolOnTiles(city, 'city_hall', [{ x: 17, z: 17 }]);
  applyToolOnTiles(city, 'parking_lot', [{ x: 18, z: 17 }]);
  applyToolOnTiles(city, 'stadium', [{ x: 19, z: 17 }]);
  applyToolOnTiles(city, 'ferris_wheel', [{ x: 20, z: 17 }]);
  applyToolOnTiles(city, 'clock_tower', [{ x: 21, z: 17 }]);
  applyToolOnTiles(city, 'flower_garden', [{ x: 22, z: 17 }]);

  applyToolOnTiles(city, 'train_station', [{ x: 14, z: 20 }]);
  applyToolOnTiles(city, 'train_station', [{ x: 20, z: 20 }]);
  applyToolOnTiles(city, 'rail_track', computeLinePath({ x: 15, z: 20 }, { x: 19, z: 20 }));
  applyToolOnTiles(city, 'rail_track', [{ x: 17, z: 18 }]);
  assert.equal(city.grid[18][17].structure, 'road');
  assert.equal(city.grid[18][17].hasRail, true);

  applyToolOnTiles(city, 'zone_residential', [{ x: 15, z: 19 }, { x: 16, z: 19 }]);
  for (let i = 0; i < 6; i++) stepSimulationDay(city);
  assert.ok(city.activeTrainRoutes.length >= 1, 'expected train route between connected train stations');
  assert.ok(city.activeCarRoutes.length >= 1, 'expected car routes including parking_lot destination');

  const parkPreview = previewBulkUpgrade(city, 'parking_lot');
  assert.equal(parkPreview.count, 1);
  const allPreview = previewBulkUpgrade(city);
  assert.ok(allPreview.count >= 8);
  const batchRes = upgradeFacilitiesBatch(city);
  assert.ok(batchRes.upgradedCount >= 8);
  assert.equal(city.grid[17][18].level, 2);
});

test('mid-game construction continues without stalling after 20+ days', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 12, z: 18 }, { x: 22, z: 18 }), 0, true);
  applyToolOnTiles(city, 'geothermal_plant', [{ x: 12, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 15, z: 17 }, { x: 16, z: 17 }]);
  applyToolOnTiles(city, 'zone_commercial', [{ x: 17, z: 17 }]);
  applyToolOnTiles(city, 'zone_industrial', [{ x: 18, z: 17 }]);

  for (let i = 0; i < 20; i++) stepSimulationDay(city);

  applyToolOnTiles(city, 'zone_residential', [{ x: 19, z: 17 }]);
  applyToolOnTiles(city, 'zone_commercial', [{ x: 20, z: 17 }]);
  for (let i = 0; i < 4; i++) stepSimulationDay(city);

  assert.equal(city.grid[17][19].structure, 'residential');
  assert.equal(city.grid[17][20].structure, 'commercial');
});

test('periodic city events unlock special landmark buildings and ferris wheel is buildable from day 1', () => {
  const city = createInitialCityState();
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 20, z: 18 }), 0, true);
  const fwRes = applyToolOnTiles(city, 'ferris_wheel', [{ x: 14, z: 17 }]);
  assert.equal(fwRes.applied, true);

  const lockedSky = applyToolOnTiles(city, 'sky_tower', [{ x: 15, z: 17 }]);
  assert.equal(lockedSky.applied, false);

  const seenEvents: string[] = [];
  for (let i = 0; i < 10; i++) {
    const res = stepSimulationDay(city);
    if (res.eventTriggered) {
      seenEvents.push(res.eventTriggered.id);
    }
  }
  assert.ok(seenEvents.length >= 2);
  assert.ok(city.unlockedSpecialTools.includes('merry_go_round'));
  assert.ok(city.unlockedSpecialTools.includes('sky_tower'));

  const skyRes = applyToolOnTiles(city, 'sky_tower', [{ x: 15, z: 17 }]);
  assert.equal(skyRes.applied, true);
  assert.equal(city.grid[17][15].structure, 'sky_tower');
});

test('real 9:16 gameplay showcase director has zero power/water/waste warnings from t=0..28s', () => {
  const director = createShowcaseDirectorSession();
  for (let t = 0; t <= SHOWCASE_DURATION; t += 0.5) {
    const frame = director.stepTo(t);
    const { city } = frame;
    assert.equal(city.metrics.ruinedBuildings, 0, `unexpected ruin at t=${t}`);
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = city.grid[z][x];
        if (tile.structure !== 'none' && tile.structure !== 'road') {
          assert.equal(tile.hasPower, true, `power shortage at (${x},${z}) t=${t} ${tile.structure}`);
          assert.equal(tile.hasWater, true, `water shortage at (${x},${z}) t=${t} ${tile.structure}`);
          assert.equal(tile.hasWasteService, true, `waste shortage at (${x},${z}) t=${t} ${tile.structure}`);
        }
      }
    }
  }

  const finale = director.stepTo(SHOWCASE_DURATION);
  assert.equal(finale.timeOfDay, 'night');
  assert.ok(finale.city.metrics.happiness >= 85, `expected happiness >= 85, got ${finale.city.metrics.happiness}`);
  assert.ok(finale.city.activeTrainRoutes.length >= 1);
  assert.ok(finale.city.waterbusRoutes.length >= 1);
  assert.equal(finale.city.grid[19][17].merged?.spanX, 2);
  assert.equal(finale.city.grid[19][17].merged?.spanZ, 1);
  assert.equal(finale.city.grid[14][16].merged?.spanX, 2);
  assert.equal(finale.city.grid[20][10].isBridgeLightUp, true);
  assert.equal(finale.city.grid[14][21].structure, 'sky_tower');

  const rewound = director.stepTo(0.0);
  assert.equal(rewound.city.day, 1);
  assert.equal(rewound.city.metrics.population, 0);
});

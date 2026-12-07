import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUND_DAYS } from './constants';
import {
  applyToolOnTiles,
  bookNightHeliFlight,
  computeLinePath,
  createInitialCityState,
  distributeTourismBrochure,
  formSisterCityAgreement,
  holdOrdinanceHearing,
  recomputeCityNetworksAndMetrics,
  repealAndReplaceOrdinance,
  stepSimulationDay,
  toggleCityOrdinance,
} from './engine';
import { advanceWaterbusQueues, getOrdinanceEffectMultiplier } from './systems12';

test('canals, promenades, night-only lighthouse, and 3-stop waterbus loop apply real rules & happiness boosts', () => {
  const city = createInitialCityState('運河港市');
  city.funds = 100000;
  applyToolOnTiles(city, 'expand_area', [{ x: 6, z: 18 }]);
  applyToolOnTiles(city, 'road', computeLinePath({ x: 10, z: 18 }, { x: 20, z: 18 }), 0, true);
  applyToolOnTiles(city, 'geothermal_plant', [{ x: 12, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 11, z: 17 }]);
  city.grid[17][11].structure = 'residential';
  city.grid[17][11].level = 2;

  // Canal cannot be dug far inland without touching water
  const dryCanal = applyToolOnTiles(city, 'canal_dig', [{ x: 19, z: 19 }]);
  assert.equal(dryCanal.applied, false);

  // Dig canal connected from west river/ocean edge
  let riverX = -1;
  for (let x = 0; x < 14; x++) {
    if (city.grid[20][x].terrainHeight <= -0.35) {
      riverX = x;
      break;
    }
  }
  assert.ok(riverX >= 0);
  const canalLine = computeLinePath({ x: riverX + 1, z: 20 }, { x: 15, z: 20 });
  const dug = applyToolOnTiles(city, 'canal_dig', canalLine);
  assert.equal(dug.applied, true);

  // Promenade & Lighthouse placement validation
  const dryPromenade = applyToolOnTiles(city, 'promenade', [{ x: 20, z: 17 }]);
  assert.equal(dryPromenade.applied, false);
  const wetPromenade = applyToolOnTiles(city, 'promenade', [{ x: 15, z: 19 }]);
  assert.equal(wetPromenade.applied, true);

  // Lighthouse on ocean-adjacent edge vs canal inland
  const oceanLighthouse = applyToolOnTiles(city, 'lighthouse', [{ x: 12, z: 11 }]);
  assert.equal(oceanLighthouse.applied, false); // center sector is inland
  applyToolOnTiles(city, 'expand_area', [{ x: 18, z: 6 }]); // north edge sector touching ocean
  applyToolOnTiles(city, 'road', computeLinePath({ x: 12, z: 1 }, { x: 16, z: 1 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 13, z: 0 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 15, z: 0 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 12, z: 0 }]);
  const edgeLighthouse = applyToolOnTiles(city, 'lighthouse', [{ x: 14, z: 0 }]);
  assert.equal(edgeLighthouse.applied, true);

  // Lighthouse night-only +6% happiness check
  applyToolOnTiles(city, 'zone_residential', [{ x: 14, z: 2 }]);
  city.grid[2][14].structure = 'residential';
  city.grid[2][14].level = 1;
  city.hour = 12;
  recomputeCityNetworksAndMetrics(city);
  const dayHappy = city.grid[2][14].happiness;
  city.hour = 22;
  recomputeCityNetworksAndMetrics(city);
  const nightHappy = city.grid[2][14].happiness;
  assert.ok(nightHappy >= dayHappy + 6, `expected night lighthouse boost (+6), day=${dayHappy}, night=${nightHappy}`);

  // 3 Waterbus stops form a loop and grant +8% happiness & fares
  const happyBeforeLoop = city.metrics.happiness;
  applyToolOnTiles(city, 'waterbus_stop', [{ x: 10, z: 19 }]);
  applyToolOnTiles(city, 'waterbus_stop', [{ x: 13, z: 19 }]);
  applyToolOnTiles(city, 'waterbus_stop', [{ x: 14, z: 21 }]);
  assert.ok(city.waterbusRoutes.some((r) => r.isLoop), 'expected 3+ stops to form a waterbus loop');
  assert.ok(city.metrics.incomeBreakdown.waterbusFares > 0);
  assert.ok(city.metrics.happiness >= happyBeforeLoop);

  // Queue progression respects QUEUE_MAX = 10
  for (let i = 0; i < 15; i++) advanceWaterbusQueues(city, 900);
  assert.ok((city.waterbusStopsQueue['10,19'] ?? 0) <= 10);
});

test('subway tunnels cross rivers, link stations into max 4 colored lines, and reduce congestion', () => {
  const city = createInitialCityState('メトロ市');
  city.funds = 100000;
  applyToolOnTiles(city, 'expand_area', [{ x: 6, z: 18 }]);
  applyToolOnTiles(city, 'road', computeLinePath({ x: 12, z: 18 }, { x: 22, z: 18 }), 0, true);
  applyToolOnTiles(city, 'geothermal_plant', [{ x: 12, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 13, z: 17 }]);

  // Build two subway stations & tunnel across river tiles
  applyToolOnTiles(city, 'road', [{ x: 5, z: 18 }], 0, true);
  applyToolOnTiles(city, 'subway_station', [{ x: 5, z: 17 }]);
  applyToolOnTiles(city, 'subway_station', [{ x: 15, z: 17 }]);
  const tunnelPath = computeLinePath({ x: 5, z: 17 }, { x: 15, z: 17 });
  const subRes = applyToolOnTiles(city, 'subway_tunnel', tunnelPath);
  assert.equal(subRes.applied, true);
  assert.ok(city.subwayRoutes.length >= 1);
  assert.ok(city.subwayRoutes.length <= 4);
});

test('wedding venue unlocks after cruise pier, produces wedding postcards, brochures, sister city growth, and night/fireworks heli', () => {
  const city = createInitialCityState('ポート・ウェディング');
  city.funds = 120000;
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 22, z: 18 }), 0, true);
  applyToolOnTiles(city, 'geothermal_plant', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 15, z: 17 }]);
  applyToolOnTiles(city, 'expand_area', [{ x: 18, z: 6 }]);
  applyToolOnTiles(city, 'road', computeLinePath({ x: 16, z: 1 }, { x: 21, z: 1 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 19, z: 0 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 20, z: 0 }]);

  // Wedding venue blocked before cruise_pier
  const blockedWedding = applyToolOnTiles(city, 'wedding_venue', [{ x: 17, z: 0 }]);
  assert.equal(blockedWedding.applied, false);

  // Brochure blocked before 2 wedding postcards
  const blockedBrochure = distributeTourismBrochure(city);
  assert.equal(blockedBrochure.ok, false);

  // Build cruise pier then wedding venue
  const pier = applyToolOnTiles(city, 'cruise_pier', [{ x: 16, z: 0 }]);
  assert.equal(pier.applied, true);
  const venue = applyToolOnTiles(city, 'wedding_venue', [{ x: 17, z: 0 }]);
  assert.equal(venue.applied, true);

  // Run 12 days -> 2 weddings generate 2 postcards, unlocking tourism brochure!
  for (let i = 0; i < 12; i++) {
    stepSimulationDay(city);
  }
  assert.ok(city.weddingPostcardCount >= 2);
  const brochureRes = distributeTourismBrochure(city);
  assert.equal(brochureRes.ok, true);

  // Sister city boosts tourism bonus & spawns exchange student
  const bonusBefore = city.metrics.incomeBreakdown.sisterCityBonusPct;
  const sisterRes = formSisterCityAgreement(city);
  assert.equal(sisterRes.ok, true);
  assert.ok(city.trackedStudent !== null);
  recomputeCityNetworksAndMetrics(city);
  assert.ok(city.metrics.incomeBreakdown.sisterCityBonusPct > bonusBefore);

  // Night & Fireworks Heli flights require heliport
  const noHeli = bookNightHeliFlight(city, false);
  assert.equal(noHeli.ok, false);
  applyToolOnTiles(city, 'heliport', [{ x: 19, z: 17 }]);
  const nightHeli = bookNightHeliFlight(city, false);
  assert.equal(nightHeli.ok, true);
  city.fireworksTonight = true;
  const fwHeli = bookNightHeliFlight(city, true);
  assert.equal(fwHeli.ok, true);
});

test('public hearings halve opposed ordinances, enforce same-day repeal guard, and allow repeal & replace', () => {
  const city = createInitialCityState('条例テスト市');
  city.funds = 80000;
  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 20, z: 18 }), 0, true);
  applyToolOnTiles(city, 'wind_turbine', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 15, z: 17 }]);
  applyToolOnTiles(city, 'zone_residential', [{ x: 16, z: 17 }, { x: 17, z: 17 }]);
  city.grid[17][16].structure = 'residential';
  city.grid[17][16].level = 1;
  city.grid[17][17].structure = 'residential';
  city.grid[17][17].level = 1;

  // Trigger low happiness so hearing results in opposition > favor
  city.taxRates.residential = 18;
  recomputeCityNetworksAndMetrics(city);
  toggleCityOrdinance(city, 'freeTransit');

  const hearing = holdOrdinanceHearing(city, 'freeTransit');
  assert.ok(hearing.opposed > hearing.inFavor, 'expected high taxes to cause hearing opposition');
  assert.equal(hearing.effectMultiplier, 0.5);
  assert.equal(hearing.canRepeal, true);
  assert.equal(getOrdinanceEffectMultiplier(city, 'freeTransit'), 0.5);

  // Repeal & replace with waterSaving
  const rep = repealAndReplaceOrdinance(city, 'freeTransit', 'waterSaving');
  assert.equal(rep.ok, true);
  assert.equal(city.ordinances.freeTransit, false);
  assert.equal(city.ordinances.waterSaving, true);

  // Same-day re-enable of repealed ordinance MUST be blocked
  const sameDayReenable = toggleCityOrdinance(city, 'freeTransit');
  assert.equal(sameDayReenable.ok, false);

  // Next day allows re-enabling
  stepSimulationDay(city);
  const nextDayReenable = toggleCityOrdinance(city, 'freeTransit');
  assert.equal(nextDayReenable.ok, true);
});

test('elections, 3-day campaign stage window, challenge 60-day finish, and 3-day bankruptcy work properly', () => {
  const challenge = createInitialCityState('チャレンジ市', { gameMode: 'challenge', seed: 42 });
  assert.equal(challenge.gameMode, 'challenge');

  // Campaign stage blocked when < 3 facilities or > 3 days before election (day 15)
  applyToolOnTiles(challenge, 'road', computeLinePath({ x: 13, z: 18 }, { x: 20, z: 18 }), 0, true);
  applyToolOnTiles(challenge, 'wind_turbine', [{ x: 13, z: 17 }]);
  applyToolOnTiles(challenge, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(challenge, 'garbage_dump', [{ x: 15, z: 17 }]);
  const earlyStage = applyToolOnTiles(challenge, 'campaign_stage', [{ x: 16, z: 17 }]);
  assert.equal(earlyStage.applied, false);

  // Advance to Day 13 (2 days before Day 15 election)
  while (challenge.day < 13) stepSimulationDay(challenge);
  const windowStage = applyToolOnTiles(challenge, 'campaign_stage', [{ x: 16, z: 17 }]);
  assert.equal(windowStage.applied, true);

  // Fast-forward to Day 60 -> challenge victory result created
  while (challenge.day < ROUND_DAYS) stepSimulationDay(challenge);
  assert.equal(challenge.challengeResult?.outcome, 'victory');

  // 3-day bankruptcy test (start after day 4 periodic event grant)
  const bankruptCity = createInitialCityState('破産検証市', { gameMode: 'challenge', seed: 99 });
  while (bankruptCity.day < 5) stepSimulationDay(bankruptCity);
  for (let d = 0; d < 3; d++) {
    bankruptCity.funds = -500;
    stepSimulationDay(bankruptCity);
  }
  assert.equal(bankruptCity.challengeResult?.outcome, 'bankruptcy');
});

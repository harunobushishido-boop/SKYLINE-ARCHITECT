import test from 'node:test';
import assert from 'node:assert/strict';
import { applyToolOnTiles, computeLinePath, createInitialCityState, stepSimulationDay } from './engine';
import { computeTutorialProgress } from './tutorial';

test('computeTutorialProgress tracks city-building milestones step by step', () => {
  const city = createInitialCityState('チュートリアル市');
  const p0 = computeTutorialProgress(city);
  assert.equal(p0.suggestedStepIndex, 0);
  assert.equal(p0.completedStepFlags.roads, false);

  applyToolOnTiles(city, 'road', computeLinePath({ x: 13, z: 18 }, { x: 18, z: 18 }), 0, true);
  const p1 = computeTutorialProgress(city);
  assert.equal(p1.completedStepFlags.roads, true);
  assert.equal(p1.suggestedStepIndex, 1);

  applyToolOnTiles(city, 'wind_turbine', [{ x: 13, z: 17 }]);
  applyToolOnTiles(city, 'water_tower', [{ x: 14, z: 17 }]);
  applyToolOnTiles(city, 'garbage_dump', [{ x: 15, z: 17 }]);
  const p2 = computeTutorialProgress(city);
  assert.equal(p2.completedStepFlags.lifelines, true);
  assert.equal(p2.suggestedStepIndex, 2);

  applyToolOnTiles(city, 'zone_residential', [
    { x: 16, z: 17 },
    { x: 17, z: 17 },
    { x: 18, z: 17 },
  ]);
  applyToolOnTiles(city, 'zone_commercial', [{ x: 16, z: 19 }]);
  const p3 = computeTutorialProgress(city);
  assert.equal(p3.completedStepFlags.zones, true);
  assert.equal(p3.suggestedStepIndex, 3);

  for (let i = 0; i < 6 && city.metrics.population < 10; i++) stepSimulationDay(city);
  const p4 = computeTutorialProgress(city);
  assert.equal(p4.completedStepFlags.growth, true);
  assert.ok(p4.suggestedStepIndex >= 4);

  applyToolOnTiles(city, 'park_small', [{ x: 17, z: 19 }]);
  const p5 = computeTutorialProgress(city);
  assert.equal(p5.completedStepFlags.advanced, true);
  assert.equal(p5.completedStepFlags.complete, true);
  assert.equal(p5.suggestedStepIndex, 5);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { userEmail, plannedIterations, toK6Stages, stairStages } from '../lib/plan.js';

test('userEmail padding minimal 5 digit', () => {
  assert.equal(userEmail(1), 'user00001@rushtix.test');
  assert.equal(userEmail(99999), 'user99999@rushtix.test');
  assert.equal(userEmail(123456), 'user123456@rushtix.test');
});

test('plannedIterations: luas trapesium', () => {
  // 0→10 selama 10 dtk (50) + tahan 10 selama 20 dtk (200) = 250
  assert.equal(plannedIterations([{ target: 10, duration: 10 }, { target: 10, duration: 20 }]), 250);
});

test('plannedIterations: startRate dan pembulatan ke atas', () => {
  // 5→6 selama 3 dtk = 16.5 → 17
  assert.equal(plannedIterations([{ target: 6, duration: 3 }], 5), 17);
  assert.equal(plannedIterations([]), 0);
});

test('toK6Stages: durasi detik → string', () => {
  assert.deepEqual(toK6Stages([{ target: 5, duration: 30 }]), [{ target: 5, duration: '30s' }]);
});

test('stairStages: naik lalu tahan per anak tangga', () => {
  assert.deepEqual(stairStages({ start: 50, step: 50, steps: 2, ramp: 10, hold: 60 }), [
    { target: 50, duration: 10 }, { target: 50, duration: 60 },
    { target: 100, duration: 10 }, { target: 100, duration: 60 },
  ]);
});

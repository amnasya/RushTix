// Pembentuk scenario arrival-rate (open model). Durasi dalam detik.
import { MAX_VUS, preAllocatedVUs } from './config.js';
import { toK6Stages } from './plan.js';

// Total VU dibagi rata ke semua scenario agar jumlahnya tidak melebihi MAX_VUS.
export function vuBudget(scenarioCount) {
  return Math.max(10, Math.floor(MAX_VUS / scenarioCount));
}

export function constantRate({ exec, rate, duration, startTime = 0, scenarioCount = 2, maxVUs: fixedMax }) {
  const maxVUs = fixedMax || vuBudget(scenarioCount);
  return {
    executor: 'constant-arrival-rate',
    exec,
    rate: Math.max(1, Math.round(rate)),
    timeUnit: '1s',
    duration: `${duration}s`,
    startTime: `${startTime}s`,
    preAllocatedVUs: Math.min(maxVUs, preAllocatedVUs(rate)),
    maxVUs,
  };
}

export function rampingRate({ exec, stages, startRate = 0, startTime = 0, scenarioCount = 2, maxVUs: fixedMax }) {
  const maxVUs = fixedMax || vuBudget(scenarioCount);
  const peak = Math.max(startRate, ...stages.map((s) => s.target));
  return {
    executor: 'ramping-arrival-rate',
    exec,
    startRate: Math.round(startRate),
    timeUnit: '1s',
    stages: toK6Stages(stages.map((s) => ({ target: Math.round(s.target), duration: s.duration }))),
    startTime: `${startTime}s`,
    preAllocatedVUs: Math.min(maxVUs, preAllocatedVUs(peak)),
    maxVUs,
  };
}

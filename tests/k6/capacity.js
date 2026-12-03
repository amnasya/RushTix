// Breakpoint / capacity test: laju naik bertangga sampai sistem melewati SLO atau error > 10%.
import { envNum, SLO_THRESHOLDS } from './lib/config.js';
import { resetData, checkAvailability, buyAsUniqueUser, usersFor } from './lib/actions.js';
import { rampingRate } from './lib/scenarios.js';
import { stairStages, plannedIterations } from './lib/plan.js';
import { makeHandleSummary } from './lib/summary.js';

const START = envNum('START', 50);
const STEP = envNum('STEP', 50);
const STEPS = envNum('STEPS', 10);
const RAMP = envNum('RAMP', 10);
const HOLD = envNum('HOLD', 60);
const AVAIL_RATIO = envNum('AVAIL_RATIO', 4);

const orderStages = stairStages({ start: START, step: STEP, steps: STEPS, ramp: RAMP, hold: HOLD });
const availStages = orderStages.map((s) => ({ target: s.target * AVAIL_RATIO, duration: s.duration }));
const planned = { availability: plannedIterations(availStages), order: plannedIterations(orderStages) };

// Jendela pengukuran tiap anak tangga = fase "tahan" (setelah ramp).
const stairs = [];
for (let i = 0; i < STEPS; i++) {
  const orderRate = START + i * STEP;
  const startSec = i * (RAMP + HOLD) + RAMP;
  stairs.push({ orderRate, availRate: orderRate * AVAIL_RATIO, startSec, endSec: startSec + HOLD });
}

export const options = {
  setupTimeout: '180s',
  scenarios: {
    cek_kuota: rampingRate({ exec: 'availability', stages: availStages }),
    beli: rampingRate({ exec: 'order', stages: orderStages }),
  },
  thresholds: {
    ...SLO_THRESHOLDS,
    http_req_failed: ['rate<0.01', { threshold: 'rate<0.10', abortOnFail: true, delayAbortEval: '30s' }],
  },
};

export function setup() {
  return resetData({ categories: 3, quotaPerCategory: 100000000, users: usersFor(planned.order), saleOpensInSeconds: 0 });
}

export function availability() {
  checkAvailability(1);
}

export function order(data) {
  buyAsUniqueUser(data, 0);
}

export const handleSummary = makeHandleSummary({
  test: 'capacity',
  params: { START, STEP, STEPS, RAMP, HOLD, AVAIL_RATIO },
  phases: [],
  stairs,
  plannedIterations: planned,
});

// Stress test: naik ke 1,5 × C, ditahan 5 menit di atas batas, lalu turun dan diamati pemulihannya.
// C = kapasitas (order/s) hasil capacity.js. TIME_SCALE < 1 hanya untuk uji-coba singkat.
import { envNum, envRequired, SLO_THRESHOLDS } from './lib/config.js';
import { resetData, checkAvailability, buyAsUniqueUser, usersFor } from './lib/actions.js';
import { rampingRate } from './lib/scenarios.js';
import { plannedIterations } from './lib/plan.js';
import { makeHandleSummary } from './lib/summary.js';

const C = envRequired('C');
const AVAIL_RATIO = envNum('AVAIL_RATIO', 4);
const TIME_SCALE = envNum('TIME_SCALE', 1);
const sec = (s) => Math.max(1, Math.round(s * TIME_SCALE));

const naik1 = sec(120);
const naik2 = sec(120);
const tahan = sec(300);
const turun = sec(30);
const pulih = sec(300);

const orderStages = [
  { target: 0.5 * C, duration: naik1 },
  { target: 1.5 * C, duration: naik2 },
  { target: 1.5 * C, duration: tahan },
  { target: 0.2 * C, duration: turun },
  { target: 0.2 * C, duration: pulih },
].map((s) => ({ target: Math.round(s.target), duration: s.duration }));
const availStages = orderStages.map((s) => ({ target: s.target * AVAIL_RATIO, duration: s.duration }));
const planned = { availability: plannedIterations(availStages), order: plannedIterations(orderStages) };

const tNaik = naik1 + naik2;
const tTahan = tNaik + tahan;
const tTurun = tTahan + turun;
const tPulih = tTurun + pulih;

export const options = {
  setupTimeout: '180s',
  scenarios: {
    cek_kuota: rampingRate({ exec: 'availability', stages: availStages }),
    beli: rampingRate({ exec: 'order', stages: orderStages }),
  },
  thresholds: SLO_THRESHOLDS,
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
  test: 'stress',
  params: { C, AVAIL_RATIO, TIME_SCALE },
  phases: [
    { name: 'naik', startSec: 0, endSec: tNaik },
    { name: 'tahan', startSec: tNaik, endSec: tTahan },
    { name: 'turun', startSec: tTahan, endSec: tTurun },
    { name: 'pemulihan', startSec: tTurun, endSec: tPulih },
  ],
  spikeEndSec: tTahan,
  plannedIterations: planned,
});

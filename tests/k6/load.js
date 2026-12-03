// Load test (beban normal) — sekaligus menghasilkan angka baseline.
import { envNum, SLO_THRESHOLDS } from './lib/config.js';
import { resetData, checkAvailability, buyAsUniqueUser, usersFor } from './lib/actions.js';
import { constantRate } from './lib/scenarios.js';
import { makeHandleSummary } from './lib/summary.js';

const AVAIL_RATE = envNum('AVAIL_RATE', 20);
const ORDER_RATE = envNum('ORDER_RATE', 5);
const DURATION = envNum('DURATION', 300);
const WARMUP = envNum('WARMUP', 60);

const planned = { availability: AVAIL_RATE * DURATION, order: ORDER_RATE * DURATION };

export const options = {
  setupTimeout: '180s',
  scenarios: {
    cek_kuota: constantRate({ exec: 'availability', rate: AVAIL_RATE, duration: DURATION }),
    beli: constantRate({ exec: 'order', rate: ORDER_RATE, duration: DURATION }),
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
  test: 'load',
  params: { AVAIL_RATE, ORDER_RATE, DURATION, warmupSec: WARMUP },
  phases: [],
  plannedIterations: planned,
});

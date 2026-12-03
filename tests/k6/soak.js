// Soak test (opsional): beban konstan ±65% kapasitas total selama ±60 menit.
// Total kapasitas request = 5 × C (C order/s + 4C cek kuota/s), dibagi 4:1.
import { envNum, envRequired, SLO_THRESHOLDS } from './lib/config.js';
import { resetData, checkAvailability, buyAsUniqueUser, usersFor } from './lib/actions.js';
import { constantRate } from './lib/scenarios.js';
import { makeHandleSummary } from './lib/summary.js';

const C = envRequired('C');
const SOAK_MULT = envNum('SOAK_MULT', 0.65);
const DURATION = envNum('DURATION', 3600);
const AVAIL_RATIO = envNum('AVAIL_RATIO', 4);

const totalRate = SOAK_MULT * (AVAIL_RATIO + 1) * C;
const orderRate = Math.max(1, Math.round(totalRate / (AVAIL_RATIO + 1)));
const availRate = Math.max(1, Math.round(totalRate - orderRate));
const planned = { availability: availRate * DURATION, order: orderRate * DURATION };

export const options = {
  setupTimeout: '180s',
  scenarios: {
    cek_kuota: constantRate({ exec: 'availability', rate: availRate, duration: DURATION }),
    beli: constantRate({ exec: 'order', rate: orderRate, duration: DURATION }),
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
  test: 'soak',
  params: { C, SOAK_MULT, DURATION, AVAIL_RATIO, availRate, orderRate },
  phases: [{ name: 'soak', startSec: 0, endSec: DURATION }],
  plannedIterations: planned,
});

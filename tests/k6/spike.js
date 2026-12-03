// Spike test pola konser (skenario inti):
//   1. normal     — cek kuota rendah, penjualan belum dibuka
//   2. pra_buka   — cek kuota melonjak ke kapasitas penuh; sebagian fans menekan beli terlalu dini (403)  [BookMyShow/Coldplay]
//   3. buka       — pembelian melonjak ke PEAK_MULT × C dalam beberapa detik                                [Ticketmaster/Oasis]
//   4. pemulihan  — beban kembali normal; recovery time diukur
// C = kapasitas (order/s) hasil capacity.js. Total request pada titik kapasitas = 5 × C.
import { envNum, envRequired, MAX_VUS, SLO_THRESHOLDS } from './lib/config.js';
import { resetData, checkAvailability, buyAsUniqueUser, usersFor } from './lib/actions.js';
import { constantRate, rampingRate } from './lib/scenarios.js';
import { plannedIterations } from './lib/plan.js';
import { makeHandleSummary } from './lib/summary.js';

const C = envRequired('C');
const NORMAL_AVAIL = envNum('NORMAL_AVAIL', 20);
const NORMAL_ORDER = envNum('NORMAL_ORDER', 5);
const PREOPEN_AVAIL = envNum('PREOPEN_AVAIL', 5 * C);
const EARLY_ORDER = envNum('EARLY_ORDER', 10);
const PEAK_MULT = envNum('PEAK_MULT', 3);
const NORMAL_SEC = envNum('NORMAL_SEC', 120);
const PREOPEN_SEC = envNum('PREOPEN_SEC', 120);
const OPEN_RAMP_SEC = envNum('OPEN_RAMP_SEC', 10);
const OPEN_HOLD_SEC = envNum('OPEN_HOLD_SEC', 50);
const RECOVERY_SEC = envNum('RECOVERY_SEC', 300);

const PEAK = Math.round(PEAK_MULT * C);
const OPEN_AT = NORMAL_SEC + PREOPEN_SEC; // detik penjualan dibuka (relatif awal scenario)
const SURGE_SEC = Math.min(30, PREOPEN_SEC); // lama cek kuota naik dari normal ke pra-buka
const DROP_SEC = 5;
const OPEN_END = OPEN_AT + OPEN_RAMP_SEC + OPEN_HOLD_SEC;
const END = OPEN_END + DROP_SEC + RECOVERY_SEC;

const availStages = [
  { target: NORMAL_AVAIL, duration: NORMAL_SEC },
  { target: PREOPEN_AVAIL, duration: SURGE_SEC },
  { target: PREOPEN_AVAIL, duration: PREOPEN_SEC - SURGE_SEC + OPEN_RAMP_SEC + OPEN_HOLD_SEC },
  { target: NORMAL_AVAIL, duration: DROP_SEC },
  { target: NORMAL_AVAIL, duration: RECOVERY_SEC },
];
const openStages = [
  { target: PEAK, duration: OPEN_RAMP_SEC },
  { target: PEAK, duration: OPEN_HOLD_SEC },
  { target: NORMAL_ORDER, duration: DROP_SEC },
  { target: NORMAL_ORDER, duration: RECOVERY_SEC },
];
const EARLY_DURATION = PREOPEN_SEC - 1;
const plannedEarly = EARLY_ORDER * EARLY_DURATION;
const plannedOpen = plannedIterations(openStages);
const OPEN_USER_OFFSET = Math.ceil(plannedEarly) + 10; // user beli_buka tidak bertabrakan dengan beli_dini

const EARLY_MAX_VUS = 50;
const SHARED_MAX_VUS = Math.floor((MAX_VUS - EARLY_MAX_VUS) / 2);

export const options = {
  setupTimeout: '180s',
  scenarios: {
    cek_kuota: rampingRate({ exec: 'availability', stages: availStages, startRate: NORMAL_AVAIL, maxVUs: SHARED_MAX_VUS }),
    beli_dini: constantRate({ exec: 'earlyOrder', rate: EARLY_ORDER, duration: EARLY_DURATION, startTime: NORMAL_SEC, maxVUs: EARLY_MAX_VUS }),
    beli_buka: rampingRate({ exec: 'openOrder', stages: openStages, startTime: OPEN_AT, maxVUs: SHARED_MAX_VUS }),
  },
  thresholds: SLO_THRESHOLDS,
};

export function setup() {
  return resetData({
    categories: 3,
    quotaPerCategory: 100000000,
    users: usersFor(OPEN_USER_OFFSET + plannedOpen),
    saleOpensInSeconds: OPEN_AT,
  });
}

export function availability() {
  checkAvailability(1);
}

export function earlyOrder(data) {
  buyAsUniqueUser(data, 0);
}

export function openOrder(data) {
  buyAsUniqueUser(data, OPEN_USER_OFFSET);
}

export const handleSummary = makeHandleSummary({
  test: 'spike',
  params: {
    C, PEAK_MULT, PEAK, NORMAL_AVAIL, NORMAL_ORDER, PREOPEN_AVAIL, EARLY_ORDER,
    NORMAL_SEC, PREOPEN_SEC, OPEN_RAMP_SEC, OPEN_HOLD_SEC, RECOVERY_SEC,
  },
  phases: [
    { name: 'normal', startSec: 0, endSec: NORMAL_SEC },
    { name: 'pra_buka', startSec: NORMAL_SEC, endSec: OPEN_AT },
    { name: 'buka', startSec: OPEN_AT, endSec: OPEN_END },
    { name: 'pemulihan', startSec: OPEN_END, endSec: END },
  ],
  spikeEndSec: OPEN_END,
  plannedIterations: {
    availability: plannedIterations(availStages, NORMAL_AVAIL),
    order: Math.ceil(plannedEarly) + plannedOpen,
  },
});

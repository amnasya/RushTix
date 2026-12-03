// Uji integritas kuota (concurrency test): apakah kursi terjual melebihi kuota, atau satu user membeli dua kali?
// VARIANT=normal (default): 100 kursi, 500 pembeli unik + 50 percobaan beli kedua, semua menembak di detik pembukaan.
// VARIANT=large           : 1.000 kursi, 10.000 pembeli unik, ditembakkan 2.000 request/detik.
// Hasil diverifikasi langsung di PostgreSQL oleh scripts/verify-quota.sql (dijalankan run-test.ps1).
import exec from 'k6/execution';
import { sleep } from 'k6';
import { envNum, MAX_VUS } from './lib/config.js';
import { resetData, buyTicket, uniqueUserIndex } from './lib/actions.js';
import { userEmail } from './lib/plan.js';
import { makeHandleSummary } from './lib/summary.js';

const VARIANT = __ENV.VARIANT || 'normal';
if (!['normal', 'large'].includes(VARIANT)) throw new Error(`VARIANT harus normal/large, didapat "${VARIANT}"`);
const LARGE = VARIANT === 'large';

const SEATS = envNum('SEATS', LARGE ? 1000 : 100);
const BUYERS = envNum('BUYERS', LARGE ? 10000 : 500);
const DUP = LARGE ? 0 : envNum('DUP', 50);
const OPEN_IN = LARGE ? 0 : envNum('OPEN_IN', 15);
const RATE = envNum('RATE', 2000);

const scenario = LARGE
  ? {
    executor: 'constant-arrival-rate',
    rate: RATE,
    timeUnit: '1s',
    duration: `${Math.ceil(BUYERS / RATE)}s`,
    preAllocatedVUs: Math.min(500, MAX_VUS),
    maxVUs: MAX_VUS,
  }
  : {
    executor: 'per-vu-iterations',
    vus: BUYERS + DUP,
    iterations: 1,
    maxDuration: '2m',
  };

export const options = {
  setupTimeout: '180s',
  scenarios: { serbu: scenario },
  thresholds: {
    server_errors: ['count==0'],
    timeouts: ['count==0'],
  },
};

export function setup() {
  return resetData({ categories: 1, quotaPerCategory: SEATS, users: BUYERS, saleOpensInSeconds: OPEN_IN });
}

export default function (data) {
  const categoryId = data.categoryIds[0];
  if (LARGE) {
    const index = uniqueUserIndex(0);
    if (index > BUYERS) return;
    buyTicket(userEmail(index), categoryId);
    return;
  }
  // VU 1..BUYERS = pembeli unik; VU BUYERS+1..BUYERS+DUP memakai ulang user 1..DUP (uji pembelian ganda).
  const vu = exec.vu.idInTest;
  const user = vu <= BUYERS ? vu : vu - BUYERS;
  const waitSec = (Date.parse(data.saleOpensAt) - Date.now()) / 1000 + 0.2;
  if (waitSec > 0) sleep(waitSec);
  buyTicket(userEmail(user), categoryId);
}

export const handleSummary = makeHandleSummary({
  test: 'quota',
  params: { VARIANT, SEATS, BUYERS, DUP, OPEN_IN, RATE: LARGE ? RATE : undefined },
  phases: [],
  plannedIterations: { order: BUYERS + DUP },
});

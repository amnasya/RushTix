// Smoke test: 1 VU, memastikan semua endpoint dan alur bisnis benar sebelum tes beban.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL } from './lib/config.js';
import { resetData, checkAvailability, buyTicket } from './lib/actions.js';
import { userEmail } from './lib/plan.js';
import { makeHandleSummary } from './lib/summary.js';

export const options = {
  scenarios: {
    smoke: { executor: 'per-vu-iterations', vus: 1, iterations: 1, maxDuration: '1m' },
  },
  thresholds: { checks: ['rate==1'] },
};

export function setup() {
  return resetData({ categories: 3, quotaPerCategory: 1000, users: 10, saleOpensInSeconds: 5 });
}

export default function (data) {
  const categoryId = data.categoryIds[0];

  const health = http.get(`${BASE_URL}/api/health`, { tags: { endpoint: 'health' } });
  check(health, { 'health 200': (r) => r.status === 200 });

  const concert = checkAvailability(1);
  check(concert, { 'konser punya 3 kategori': (r) => r.status === 200 && r.json('categories').length === 3 });

  check(buyTicket(userEmail(1), categoryId), { 'beli sebelum buka → 403 SALE_NOT_OPEN': (c) => c === 'not_open' });

  const waitSec = (Date.parse(data.saleOpensAt) - Date.now()) / 1000 + 0.5;
  if (waitSec > 0) sleep(waitSec);

  check(buyTicket(userEmail(1), categoryId), { 'beli setelah buka → 201': (c) => c === 'success' });
  check(buyTicket(userEmail(1), categoryId), { 'beli lagi → 409 ALREADY_PURCHASED': (c) => c === 'duplicate' });

  const unknown = http.post(`${BASE_URL}/api/orders`, JSON.stringify({ email: 'tidak-ada@rushtix.test', categoryId }), {
    headers: { 'Content-Type': 'application/json' },
    tags: { endpoint: 'smoke-404' },
    responseCallback: http.expectedStatuses(404),
  });
  check(unknown, { 'email tak dikenal → 404': (r) => r.status === 404 && r.json('code') === 'NOT_FOUND' });
}

export const handleSummary = makeHandleSummary({
  test: 'smoke',
  params: {},
  phases: [],
  plannedIterations: { availability: 1, order: 3 },
});

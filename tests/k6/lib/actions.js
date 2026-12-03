import http from 'k6/http';
import exec from 'k6/execution';
import { check } from 'k6';
import { BASE_URL, REQUEST_TIMEOUT } from './config.js';
import { classifyOrder } from './classify.js';
import { COUNTER_BY_CLASS, serverErrors, timeouts } from './metrics.js';
import { userEmail } from './plan.js';

// 403 SALE_NOT_OPEN dan 409 SOLD_OUT/ALREADY_PURCHASED adalah perilaku bisnis yang benar,
// jadi tidak dihitung di http_req_failed. Yang tersisa hanya error sesungguhnya.
http.setResponseCallback(http.expectedStatuses(200, 201, 403, 409));

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export function resetData(options) {
  const res = http.post(`${BASE_URL}/api/admin/reset`, JSON.stringify(options), {
    headers: JSON_HEADERS,
    timeout: '120s',
    tags: { endpoint: 'admin', name: 'POST /api/admin/reset' },
  });
  if (res.status !== 200) {
    throw new Error(`Reset gagal: HTTP ${res.status} ${res.body}`);
  }
  return res.json();
}

export function checkAvailability(concertId = 1) {
  const res = http.get(`${BASE_URL}/api/concerts/${concertId}`, {
    timeout: REQUEST_TIMEOUT,
    tags: { endpoint: 'availability', name: 'GET /api/concerts/:id' },
  });
  check(res, { 'cek kuota 200': (r) => r.status === 200 });
  if (res.status === 0) timeouts.add(1, { endpoint: 'availability' });
  else if (res.status >= 500) serverErrors.add(1, { endpoint: 'availability' });
  return res;
}

export function buyTicket(email, categoryId) {
  const res = http.post(`${BASE_URL}/api/orders`, JSON.stringify({ email, categoryId }), {
    headers: JSON_HEADERS,
    timeout: REQUEST_TIMEOUT,
    tags: { endpoint: 'order', name: 'POST /api/orders' },
  });
  let code;
  try {
    code = res.json('code');
  } catch (err) {
    code = undefined;
  }
  const classification = classifyOrder(res.status, code);
  COUNTER_BY_CLASS[classification].add(1, { endpoint: 'order' });
  return classification;
}

// Nomor user unik per pembelian: offset scenario + nomor iterasi global scenario (mulai 1).
export function uniqueUserIndex(offset) {
  return offset + exec.scenario.iterationInTest + 1;
}

// Satu pembelian oleh user unik; kategori bergilir agar beban tersebar ke semua kategori.
export function buyAsUniqueUser(data, offset = 0) {
  const index = uniqueUserIndex(offset);
  const categoryId = data.categoryIds[index % data.categoryIds.length];
  return buyTicket(userEmail(index), categoryId);
}

// Jumlah user yang perlu di-seed: rencana pembelian + 20% cadangan.
export function usersFor(plannedOrders) {
  return Math.min(2000000, Math.ceil(plannedOrders * 1.2) + 100);
}

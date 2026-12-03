const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { testContext } = require('./helpers');

async function reset(app, body) {
  const res = await request(app).post('/api/admin/reset').send(body);
  assert.equal(res.status, 200);
  return res.body;
}

test('GET /api/concerts/1 → konser + 3 kategori, belum buka', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  await reset(ctx.app, { quotaPerCategory: 100, saleOpensInSeconds: 60 });
  const res = await request(ctx.app).get('/api/concerts/1');
  assert.equal(res.status, 200);
  assert.equal(res.body.id, 1);
  assert.equal(res.body.name, 'Aurora Night Live');
  assert.equal(res.body.venue, 'Nusantara Arena');
  assert.equal(res.body.saleOpen, false);
  assert.ok(res.body.saleOpensAt && res.body.serverTime && res.body.startsAt);
  assert.equal(res.body.categories.length, 3);
  assert.deepEqual(res.body.categories[0], { id: res.body.categories[0].id, name: 'Festival', price: 750000, quota: 100, remaining: 100 });
});

test('GET /api/concerts/1 → saleOpen true bila saleOpensInSeconds 0', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  await reset(ctx.app, { saleOpensInSeconds: 0 });
  const res = await request(ctx.app).get('/api/concerts/1');
  assert.equal(res.body.saleOpen, true);
});

test('remaining = quota - sold', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  const r = await reset(ctx.app, { categories: 1, quotaPerCategory: 10 });
  await ctx.pool.query('UPDATE ticket_categories SET sold = 4 WHERE id = $1', [r.categoryIds[0]]);
  const res = await request(ctx.app).get('/api/concerts/1');
  assert.equal(res.body.categories[0].remaining, 6);
});

test('id bukan angka atau tidak ada → 404 NOT_FOUND', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  await reset(ctx.app, {});
  for (const id of ['abc', '999', '0', '-1', '1.5']) {
    const res = await request(ctx.app).get(`/api/concerts/${id}`);
    assert.equal(res.status, 404, `id ${id}`);
    assert.equal(res.body.code, 'NOT_FOUND', `id ${id}`);
  }
});

test('cache menyajikan data lama sampai kedaluwarsa, dan dibersihkan oleh reset', async (t) => {
  const ctx = await testContext({ cacheMs: 60000 });
  t.after(() => ctx.close());
  await reset(ctx.app, { quotaPerCategory: 100 });
  const first = await request(ctx.app).get('/api/concerts/1');
  assert.equal(first.body.categories[0].remaining, 100);
  await ctx.pool.query('UPDATE ticket_categories SET sold = 5');
  const cached = await request(ctx.app).get('/api/concerts/1');
  assert.equal(cached.body.categories[0].remaining, 100);
  await reset(ctx.app, { quotaPerCategory: 7 });
  const fresh = await request(ctx.app).get('/api/concerts/1');
  assert.equal(fresh.body.categories[0].remaining, 7);
});

test('tanpa cache (cacheMs 0) selalu membaca data terbaru', async (t) => {
  const ctx = await testContext({ cacheMs: 0 });
  t.after(() => ctx.close());
  await reset(ctx.app, { quotaPerCategory: 100 });
  await request(ctx.app).get('/api/concerts/1');
  await ctx.pool.query('UPDATE ticket_categories SET sold = 5');
  const res = await request(ctx.app).get('/api/concerts/1');
  assert.equal(res.body.categories[0].remaining, 95);
});

test('cache single-flight: 20 request bersamaan saat cache kosong hanya memuat dari DB sekali', async (t) => {
  const { createAvailabilityService } = require('../src/availability');
  const ctx = await testContext();
  t.after(() => ctx.close());
  await reset(ctx.app, { quotaPerCategory: 100 });
  let queries = 0;
  const countingPool = { query: (...args) => { queries += 1; return ctx.pool.query(...args); } };
  const service = createAvailabilityService(countingPool, { cacheMs: 60000 });
  const results = await Promise.all(Array.from({ length: 20 }, () => service.get(1)));
  assert.ok(results.every((r) => r.categories[0].remaining === 100));
  assert.equal(queries, 2); // 1 kali muat = 2 query (konser + kategori)
});

test('cache: hasil muat yang dimulai sebelum clear() tidak disimpan sebagai data terbaru', async (t) => {
  const { createAvailabilityService } = require('../src/availability');
  const ctx = await testContext();
  t.after(() => ctx.close());
  await reset(ctx.app, { quotaPerCategory: 100 });
  const service = createAvailabilityService(ctx.pool, { cacheMs: 60000 });
  const inFlight = service.get(1); // muat dimulai...
  service.clear(); // ...lalu reset terjadi sebelum muat selesai
  await inFlight;
  await ctx.pool.query('UPDATE ticket_categories SET sold = 5');
  const fresh = await service.get(1);
  assert.equal(fresh.categories[0].remaining, 95);
});

test('cache: kegagalan muat tidak disimpan di cache', async (t) => {
  const { createAvailabilityService } = require('../src/availability');
  const ctx = await testContext();
  t.after(() => ctx.close());
  await reset(ctx.app, { quotaPerCategory: 100 });
  let fail = true;
  const flakyPool = { query: (...args) => (fail ? Promise.reject(new Error('db down')) : ctx.pool.query(...args)) };
  const service = createAvailabilityService(flakyPool, { cacheMs: 60000 });
  await assert.rejects(service.get(1), /db down/);
  fail = false;
  assert.equal((await service.get(1)).categories[0].remaining, 100);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { testContext } = require('./helpers');

const email = (i) => `user${String(i).padStart(5, '0')}@rushtix.test`;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, k) => from + k);

async function setup(t, { mode = 'safe', reset }) {
  const ctx = await testContext({ mode });
  t.after(() => ctx.close());
  const res = await request(ctx.app).post('/api/admin/reset').send(reset);
  assert.equal(res.status, 200);
  const post = (body) => request(ctx.app).post('/api/orders').send(body);
  const count = async () => (await ctx.pool.query('SELECT count(*)::int n FROM orders')).rows[0].n;
  const soldOf = async (id) => (await ctx.pool.query('SELECT sold FROM ticket_categories WHERE id = $1', [id])).rows[0].sold;
  return { ctx, post, count, soldOf, categoryId: res.body.categoryIds[0], concertId: res.body.concertId };
}

test('safe: 30 pembeli paralel, kuota 10 → tepat 10 order', async (t) => {
  const { post, count, soldOf, categoryId } = await setup(t, {
    reset: { categories: 1, quotaPerCategory: 10, users: 30, saleOpensInSeconds: 0 },
  });
  const res = await Promise.all(range(1, 30).map((i) => post({ email: email(i), categoryId })));
  assert.equal(res.filter((r) => r.status === 201).length, 10);
  const rejected = res.filter((r) => r.status !== 201);
  assert.equal(rejected.length, 20);
  assert.ok(rejected.every((r) => r.status === 409 && r.body.code === 'SOLD_OUT'));
  assert.equal(await count(), 10);
  assert.equal(await soldOf(categoryId), 10);
});

test('safe: user yang sama 10× paralel → 1 order', async (t) => {
  const { post, count, soldOf, categoryId } = await setup(t, {
    reset: { categories: 1, quotaPerCategory: 100, users: 5, saleOpensInSeconds: 0 },
  });
  const res = await Promise.all(range(1, 10).map(() => post({ email: email(1), categoryId })));
  assert.equal(res.filter((r) => r.status === 201).length, 1);
  const rejected = res.filter((r) => r.status !== 201);
  assert.ok(rejected.every((r) => r.status === 409 && r.body.code === 'ALREADY_PURCHASED'));
  assert.equal(await count(), 1);
  assert.equal(await soldOf(categoryId), 1);
});

test('201 berisi orderId, concertId, categoryId', async (t) => {
  const { post, categoryId, concertId } = await setup(t, {
    reset: { categories: 1, quotaPerCategory: 5, users: 5, saleOpensInSeconds: 0 },
  });
  const res = await post({ email: email(1), categoryId });
  assert.equal(res.status, 201);
  assert.ok(Number.isInteger(res.body.orderId));
  assert.equal(res.body.concertId, concertId);
  assert.equal(res.body.categoryId, categoryId);
});

test('403 SALE_NOT_OPEN sebelum penjualan dibuka', async (t) => {
  const { post, count, categoryId } = await setup(t, {
    reset: { categories: 1, quotaPerCategory: 5, users: 5, saleOpensInSeconds: 60 },
  });
  const res = await post({ email: email(1), categoryId });
  assert.equal(res.status, 403);
  assert.equal(res.body.code, 'SALE_NOT_OPEN');
  assert.equal(await count(), 0);
});

test('saleOpensInSeconds 0 → langsung bisa membeli', async (t) => {
  const { post, categoryId } = await setup(t, {
    reset: { categories: 1, quotaPerCategory: 5, users: 5, saleOpensInSeconds: 0 },
  });
  assert.equal((await post({ email: email(1), categoryId })).status, 201);
});

test('404 NOT_FOUND untuk email atau kategori tidak dikenal', async (t) => {
  const { post, categoryId } = await setup(t, {
    reset: { categories: 1, quotaPerCategory: 5, users: 5, saleOpensInSeconds: 0 },
  });
  const unknownUser = await post({ email: 'unknown@x.test', categoryId });
  assert.equal(unknownUser.status, 404);
  assert.equal(unknownUser.body.code, 'NOT_FOUND');
  const unknownCategory = await post({ email: email(1), categoryId: 999 });
  assert.equal(unknownCategory.status, 404);
  assert.equal(unknownCategory.body.code, 'NOT_FOUND');
});

test('400 INVALID_REQUEST untuk body rusak', async (t) => {
  const { ctx, post } = await setup(t, {
    reset: { categories: 1, quotaPerCategory: 5, users: 5, saleOpensInSeconds: 0 },
  });
  const bodies = [{}, { email: email(1) }, { email: email(1), categoryId: '1' },
    { email: email(1), categoryId: 1.5 }, { email: '', categoryId: 1 }, { email: 5, categoryId: 1 }];
  for (const body of bodies) {
    const res = await post(body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.body.code, 'INVALID_REQUEST', JSON.stringify(body));
  }
  const broken = await request(ctx.app).post('/api/orders').set('Content-Type', 'application/json').send('{oops');
  assert.equal(broken.status, 400);
  assert.equal(broken.body.code, 'INVALID_REQUEST');
});

test('naive: alur berurutan tetap benar', async (t) => {
  const { post, soldOf, count, categoryId } = await setup(t, {
    mode: 'naive',
    reset: { categories: 1, quotaPerCategory: 2, users: 5, saleOpensInSeconds: 0 },
  });
  assert.equal((await post({ email: email(1), categoryId })).status, 201);
  const dup = await post({ email: email(1), categoryId });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.code, 'ALREADY_PURCHASED');
  assert.equal((await post({ email: email(2), categoryId })).status, 201);
  const soldOut = await post({ email: email(3), categoryId });
  assert.equal(soldOut.status, 409);
  assert.equal(soldOut.body.code, 'SOLD_OUT');
  assert.equal(await soldOf(categoryId), 2);
  assert.equal(await count(), 2);
});

test('naive: 403 dan 404 sama seperti safe', async (t) => {
  const { post, categoryId } = await setup(t, {
    mode: 'naive',
    reset: { categories: 1, quotaPerCategory: 2, users: 5, saleOpensInSeconds: 60 },
  });
  assert.equal((await post({ email: email(1), categoryId })).body.code, 'SALE_NOT_OPEN');
  assert.equal((await post({ email: 'nobody@x.test', categoryId })).body.code, 'NOT_FOUND');
});

test('error tak terduga → 500 INTERNAL_ERROR berformat JSON', async (t) => {
  const { ctx, post, categoryId } = await setup(t, {
    reset: { categories: 1, quotaPerCategory: 5, users: 5, saleOpensInSeconds: 0 },
  });
  await ctx.pool.query('DROP TABLE orders CASCADE');
  const res = await post({ email: email(1), categoryId });
  assert.equal(res.status, 500);
  assert.equal(res.body.code, 'INTERNAL_ERROR');
});

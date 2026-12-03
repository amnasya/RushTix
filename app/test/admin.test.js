const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { testContext } = require('./helpers');

test('POST /api/admin/reset → 200 dengan hasil reset', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  const before = Date.now();
  const res = await request(ctx.app)
    .post('/api/admin/reset')
    .send({ categories: 1, quotaPerCategory: 100, users: 500, saleOpensInSeconds: 15 });
  assert.equal(res.status, 200);
  assert.equal(res.body.categoryIds.length, 1);
  assert.equal(res.body.users, 500);
  const diff = (new Date(res.body.saleOpensAt).getTime() - before) / 1000;
  assert.ok(diff > 12 && diff < 18, `selisih ${diff} detik`);
});

test('POST /api/admin/reset opsi tidak valid → 400 INVALID_REQUEST', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  const res = await request(ctx.app).post('/api/admin/reset').send({ categories: 9 });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_REQUEST');
});

test('POST /api/admin/reset saat admin dimatikan → 404', async (t) => {
  const ctx = await testContext({ adminEnabled: false });
  t.after(() => ctx.close());
  const res = await request(ctx.app).post('/api/admin/reset').send({});
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'NOT_FOUND');
});

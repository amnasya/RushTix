const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { testContext } = require('./helpers');

test('GET /metrics memuat metrik order, pool, http, dan event loop', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  const reset = await request(ctx.app).post('/api/admin/reset')
    .send({ categories: 1, quotaPerCategory: 5, users: 5, saleOpensInSeconds: 0 });
  const categoryId = reset.body.categoryIds[0];
  assert.equal((await request(ctx.app).post('/api/orders').send({ email: 'user00001@rushtix.test', categoryId })).status, 201);
  assert.equal((await request(ctx.app).post('/api/orders').send({ email: 'user00001@rushtix.test', categoryId })).status, 409);
  assert.equal((await request(ctx.app).get('/api/concerts/1')).status, 200);

  const res = await request(ctx.app).get('/metrics');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /text\/plain/);
  assert.match(res.text, /rushtix_order_results_total\{code="CREATED"\} 1/);
  assert.match(res.text, /rushtix_order_results_total\{code="ALREADY_PURCHASED"\} 1/);
  assert.match(res.text, /rushtix_db_pool_connections\{state="waiting"\} \d+/);
  assert.match(res.text, /rushtix_db_pool_connections\{state="total"\} \d+/);
  assert.match(res.text, /http_request_duration_seconds_bucket\{[^}]*route="\/api\/concerts\/:id"/);
  assert.match(res.text, /http_request_duration_seconds_bucket\{[^}]*route="\/api\/orders"[^}]*status="201"/);
  assert.match(res.text, /nodejs_eventloop_lag_seconds/);
  assert.match(res.text, /process_cpu_seconds_total/);
});

test('route tak dikenal dicatat sebagai "unmatched" (label tidak meledak)', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  await request(ctx.app).get('/tidak-ada/12345');
  const res = await request(ctx.app).get('/metrics');
  assert.match(res.text, /http_request_duration_seconds_bucket\{[^}]*route="unmatched"/);
  assert.doesNotMatch(res.text, /route="\/tidak-ada\/12345"/);
});

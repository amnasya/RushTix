const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { testContext } = require('./helpers');

test('GET /api/health → 200 ok + mode', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  const res = await request(ctx.app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.mode, 'safe');
});

test('GET /api/health → 503 bila DB tidak terjangkau', async (t) => {
  const { loadConfig } = require('../src/config');
  const { createPool } = require('../src/db');
  const { createApp } = require('../src/app');
  const config = loadConfig({ DATABASE_URL: 'postgres://rushtix:rushtix@127.0.0.1:1/rushtix' });
  const pool = createPool(config);
  t.after(() => pool.end());
  const res = await request(createApp({ config, pool })).get('/api/health');
  assert.equal(res.status, 503);
  assert.equal(res.body.code, 'DB_UNAVAILABLE');
});

test('GET / → halaman web RushTix', async (t) => {
  const ctx = await testContext();
  t.after(() => ctx.close());
  const res = await request(ctx.app).get('/');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /text\/html/);
  assert.match(res.text, /RushTix/);
});

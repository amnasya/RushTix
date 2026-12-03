const test = require('node:test');
const assert = require('node:assert/strict');
const { loadConfig } = require('../src/config');

test('default config', () => {
  const c = loadConfig({});
  assert.deepEqual(c, {
    port: 3000,
    databaseUrl: 'postgres://rushtix:rushtix@localhost:5433/rushtix',
    purchaseMode: 'safe',
    dbPoolSize: 10,
    availabilityCacheMs: 0,
    adminEnabled: true,
  });
});

test('membaca env', () => {
  const c = loadConfig({
    PURCHASE_MODE: 'naive',
    DB_POOL_SIZE: '30',
    AVAILABILITY_CACHE_MS: '500',
    ADMIN_ENABLED: 'false',
  });
  assert.equal(c.purchaseMode, 'naive');
  assert.equal(c.dbPoolSize, 30);
  assert.equal(c.availabilityCacheMs, 500);
  assert.equal(c.adminEnabled, false);
});

test('mode tidak valid ditolak', () => {
  assert.throws(() => loadConfig({ PURCHASE_MODE: 'fast' }));
});

test('pool 0 ditolak', () => {
  assert.throws(() => loadConfig({ DB_POOL_SIZE: '0' }));
});

test('cache negatif ditolak', () => {
  assert.throws(() => loadConfig({ AVAILABILITY_CACHE_MS: '-1' }));
});

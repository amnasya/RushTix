const test = require('node:test');
const assert = require('node:assert/strict');
const { testContext } = require('./helpers');
const { resetDatabase, validateResetOptions, isDatabaseInitialized } = require('../src/schema');

let ctx;
test.before(async () => { ctx = await testContext(); });
test.after(() => ctx.close());

test('reset safe: 3 kategori, kuota, user, constraint unik', async () => {
  const { pool } = ctx;
  const r = await resetDatabase(pool, 'safe', validateResetOptions({ quotaPerCategory: 50, users: 20, saleOpensInSeconds: 0 }));
  assert.equal(r.concertId, 1);
  assert.equal(r.categoryIds.length, 3);
  assert.equal(r.mode, 'safe');
  assert.equal(r.users, 20);
  const cats = (await pool.query('SELECT name, price, quota, sold FROM ticket_categories ORDER BY id')).rows;
  assert.deepEqual(cats.map((c) => c.name), ['Festival', 'CAT 1', 'VIP']);
  assert.deepEqual(cats.map((c) => c.price), [750000, 1500000, 3000000]);
  assert.ok(cats.every((c) => c.quota === 50 && c.sold === 0));
  assert.equal((await pool.query('SELECT count(*)::int n FROM users')).rows[0].n, 20);
  const con = await pool.query("SELECT 1 FROM pg_constraint WHERE conname = 'orders_concert_user_unique'");
  assert.equal(con.rowCount, 1);
});

test('reset naive: tanpa constraint unik, 1 kategori', async () => {
  const r = await resetDatabase(ctx.pool, 'naive', validateResetOptions({ categories: 1 }));
  assert.equal(r.categoryIds.length, 1);
  const con = await ctx.pool.query("SELECT 1 FROM pg_constraint WHERE conname = 'orders_concert_user_unique'");
  assert.equal(con.rowCount, 0);
});

test('email user >= 100000 tidak terpotong', async () => {
  await resetDatabase(ctx.pool, 'safe', validateResetOptions({ users: 100005 }));
  const q = await ctx.pool.query('SELECT email FROM users WHERE id IN (1, 100005) ORDER BY id');
  assert.deepEqual(q.rows.map((r) => r.email), ['user00001@rushtix.test', 'user100005@rushtix.test']);
});

test('sale_opens_at mengikuti saleOpensInSeconds', async () => {
  const before = Date.now();
  const r = await resetDatabase(ctx.pool, 'safe', validateResetOptions({ saleOpensInSeconds: 30 }));
  const diff = (new Date(r.saleOpensAt).getTime() - before) / 1000;
  assert.ok(diff > 27 && diff < 33, `selisih ${diff} detik`);
});

test('isDatabaseInitialized', async () => {
  await resetDatabase(ctx.pool, 'safe', validateResetOptions({}));
  assert.equal(await isDatabaseInitialized(ctx.pool), true);
  await ctx.pool.query('DROP TABLE IF EXISTS orders, users, ticket_categories, concerts CASCADE');
  assert.equal(await isDatabaseInitialized(ctx.pool), false);
});

test('opsi default', () => {
  assert.deepEqual(validateResetOptions({}), { categories: 3, quotaPerCategory: 100, users: 1000, saleOpensInSeconds: 60 });
  assert.deepEqual(validateResetOptions(undefined), { categories: 3, quotaPerCategory: 100, users: 1000, saleOpensInSeconds: 60 });
});

test('opsi tidak valid ditolak', () => {
  assert.throws(() => validateResetOptions({ categories: 4 }), { name: 'ValidationError' });
  assert.throws(() => validateResetOptions({ categories: 0 }), { name: 'ValidationError' });
  assert.throws(() => validateResetOptions({ users: 1.5 }), { name: 'ValidationError' });
  assert.throws(() => validateResetOptions({ users: '10' }), { name: 'ValidationError' });
  assert.throws(() => validateResetOptions({ quotaPerCategory: 0 }), { name: 'ValidationError' });
  assert.throws(() => validateResetOptions({ saleOpensInSeconds: 90000 }), { name: 'ValidationError' });
});

test('sale_opens_at dihitung setelah seed selesai (seed besar tidak memajukan jam buka)', async () => {
  const r = await resetDatabase(ctx.pool, 'safe', validateResetOptions({ users: 400000, saleOpensInSeconds: 5 }));
  const db = await ctx.pool.query('SELECT extract(epoch FROM ($1::timestamptz - clock_timestamp())) AS sisa', [r.saleOpensAt]);
  const sisa = Number(db.rows[0].sisa);
  assert.ok(sisa > 4.5, `penjualan dibuka ${sisa.toFixed(2)} detik lagi, seharusnya ±5`);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  percentile, windowStats, recoveryTimeSec, capacityFromStairs, k6Saturation, parseExtraTags, renderMarkdown,
} = require('../lib/analysis');

const mk = (t, endpoint, durationMs, status = 200) => ({ t, endpoint, status, durationMs });
const BASE = { availability: 50, order: 100 };

test('percentile nearest-rank', () => {
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95), 10);
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50), 5);
  assert.equal(percentile([5], 50), 5);
  assert.ok(Number.isNaN(percentile([], 95)));
});

test('windowStats: rps, p95, error rate, sukses per detik', () => {
  const s = [
    mk(0.1, 'order', 10, 201), mk(0.2, 'order', 20, 409), mk(1.1, 'order', 30, 503),
    mk(1.5, 'order', 40, 0), mk(1.6, 'availability', 5, 200), mk(5, 'order', 99, 201),
  ];
  const w = windowStats(s, { fromSec: 0, toSec: 2, endpoint: 'order' });
  assert.equal(w.count, 4);
  assert.equal(w.rps, 2);
  assert.equal(w.p95, 40);
  assert.equal(w.errorRate, 0.5);
  assert.equal(w.successPerSec, 0.5);
  const all = windowStats(s, { fromSec: 0, toSec: 2 });
  assert.equal(all.count, 5);
});

test('recovery: pulih 20 dtk setelah spike berakhir', () => {
  const s = [];
  for (let t = 0; t < 60; t++) s.push(mk(t + 0.5, 'availability', 2000)); // lambat sampai detik 60
  for (let t = 60; t < 200; t++) s.push(mk(t + 0.5, 'availability', 40)); // normal sejak detik 60
  // spike berakhir di 40; latensi normal sejak detik 60 → recovery 20 (bukan 30: lebar jendela tidak ikut dihitung)
  assert.equal(recoveryTimeSec(s, { spikeEndSec: 40, baselineP95: BASE }), 20);
});

test('recovery: langsung normal → 0', () => {
  const s = Array.from({ length: 100 }, (_, t) => mk(t + 0.5, 'availability', 40));
  assert.equal(recoveryTimeSec(s, { spikeEndSec: 20, baselineP95: BASE }), 0);
});

test('recovery: tidak pulih → null', () => {
  const s = Array.from({ length: 100 }, (_, t) => mk(t, 'availability', 900));
  assert.equal(recoveryTimeSec(s, { spikeEndSec: 10, baselineP95: BASE }), null);
});

test('recovery: error > 1% menunda pemulihan', () => {
  const s = [];
  for (let t = 0; t < 200; t++) {
    s.push(mk(t + 0.1, 'availability', 40));
    if (t < 100) s.push(mk(t + 0.2, 'availability', 40, 503));
  }
  // error berhenti setelah detik 100 → recovery 50
  assert.equal(recoveryTimeSec(s, { spikeEndSec: 50, baselineP95: BASE }), 50);
});

test('recovery: semua endpoint harus normal', () => {
  const s = [];
  for (let t = 0; t < 200; t++) {
    s.push(mk(t + 0.5, 'availability', 40));
    s.push(mk(t + 0.6, 'order', t < 100 ? 5000 : 80));
  }
  // order normal sejak detik 100 → recovery 50
  assert.equal(recoveryTimeSec(s, { spikeEndSec: 50, baselineP95: BASE }), 50);
});

test('capacityFromStairs: anak tangga tertinggi yang memenuhi SLO', () => {
  const rows = [
    { orderRate: 50, p95Availability: 40, p95Order: 90, errorRate: 0 },
    { orderRate: 100, p95Availability: 300, p95Order: 800, errorRate: 0.002 },
    { orderRate: 150, p95Availability: 900, p95Order: 2500, errorRate: 0.04 },
  ];
  assert.deepEqual(capacityFromStairs(rows), { capacity: 100, passedAfterFailure: false });
  assert.deepEqual(capacityFromStairs([{ orderRate: 50, p95Availability: 600, p95Order: 90, errorRate: 0 }]),
    { capacity: null, passedAfterFailure: false });
});

test('capacityFromStairs: anak tangga yang lolos SETELAH ada yang gagal tidak dihitung', () => {
  const rows = [
    { orderRate: 50, p95Availability: 40, p95Order: 4000, errorRate: 0 },
    { orderRate: 100, p95Availability: 40, p95Order: 90, errorRate: 0 },
  ];
  assert.deepEqual(capacityFromStairs(rows), { capacity: null, passedAfterFailure: true });
});

test('capacityFromStairs: dropped > 1% dari request yang direncanakan dianggap gagal', () => {
  const rows = [
    { orderRate: 50, p95Availability: 40, p95Order: 90, errorRate: 0, dropped: 10, offered: 15000 },
    { orderRate: 100, p95Availability: 40, p95Order: 90, errorRate: 0, dropped: 900, offered: 30000 },
  ];
  assert.deepEqual(capacityFromStairs(rows), { capacity: 50, passedAfterFailure: false });
});

test('k6Saturation butuh 3 sampel berturut-turut', () => {
  const line = (cpu) => ({ Name: 'rushtix-k6', CPUPerc: `${cpu}%` });
  const other = { Name: 'rushtix-app-1', CPUPerc: '99%' };
  assert.deepEqual(k6Saturation([line(560), line(100), other, line(560), line(560)]), { maxCpuPct: 560, saturated: false });
  assert.equal(k6Saturation([line(560), line(570), line(590)]).saturated, true);
  assert.deepEqual(k6Saturation([]), { maxCpuPct: null, saturated: false });
});

test('parseExtraTags', () => {
  assert.deepEqual(parseExtraTags('k6_feature_native_histograms=true&endpoint=order&testid=x'),
    { k6_feature_native_histograms: 'true', endpoint: 'order', testid: 'x' });
  assert.deepEqual(parseExtraTags(''), {});
});

test('renderMarkdown memuat judul dan tabel endpoint', () => {
  const md = renderMarkdown({
    runId: 'r1', test: 'load', mode: 'safe', durationSec: 10,
    endpoints: { availability: { count: 10, rps: 1, p50: 1, p95: 2, p99: 3, errorRate: 0, successPerSec: 1 } },
    counters: { orders_success: 5 }, droppedIterations: 0, offered: { order: 5 }, served: { order: 5 },
    saturation: { maxCpuPct: 20, saturated: false },
  });
  assert.match(md, /# Analisis r1/);
  assert.match(md, /\| availability \|/);
});

test('recovery: noise beberapa ms di atas 1,2× baseline kecil tidak dianggap belum pulih', () => {
  // baseline order 12 ms; 1,2× = 14,4 ms. Jendela berisi 16 ms (selisih 4 ms) masih dianggap normal
  // karena toleransi absolut minimum 50 ms.
  const s = [];
  for (let t = 0; t < 100; t++) s.push(mk(t + 0.5, 'order', t % 20 === 0 ? 16 : 9, 201));
  assert.equal(recoveryTimeSec(s, { spikeEndSec: 10, baselineP95: { order: 12 } }), 0);
});

test('recovery: degradasi nyata (p95 jauh di atas baseline + 50 ms) tetap terdeteksi', () => {
  const s = [];
  for (let t = 0; t < 100; t++) s.push(mk(t + 0.5, 'order', 70, 201));
  assert.equal(recoveryTimeSec(s, { spikeEndSec: 10, baselineP95: { order: 12 } }), null);
});

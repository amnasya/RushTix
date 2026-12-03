#!/usr/bin/env node
// Analisis satu folder hasil run: node scripts/analyze.js <runDir> [--baseline <folder run load>]
// Menulis analysis.json + analysis.md ke folder run.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const readline = require('node:readline');
const {
  isError, windowStats, recoveryTimeSec, capacityFromStairs, k6Saturation, parseExtraTags, renderMarkdown,
} = require('./lib/analysis');

const ENDPOINTS = ['availability', 'order'];
const COUNTERS = ['orders_success', 'orders_sold_out', 'orders_duplicate', 'orders_not_open',
  'server_errors', 'timeouts', 'unexpected_responses'];

function readJson(file, fallback = undefined) {
  if (!fs.existsSync(file)) {
    if (fallback !== undefined) return fallback;
    throw new Error(`File tidak ditemukan: ${file}`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

async function readSamples(csvGzPath) {
  const rl = readline.createInterface({
    input: fs.createReadStream(csvGzPath).pipe(zlib.createGunzip()),
    crlfDelay: Infinity,
  });
  let header = null;
  const samples = [];
  const dropped = [];
  let t0 = Infinity;
  for await (const line of rl) {
    if (!line) continue;
    const cols = line.split(',');
    if (!header) {
      header = Object.fromEntries(cols.map((name, i) => [name, i]));
      continue;
    }
    const metric = cols[header.metric_name];
    if (metric === 'http_req_duration') {
      const group = cols[header.group];
      if (group === '::setup' || group === '::teardown') continue;
      const endpoint = parseExtraTags(cols[header.extra_tags]).endpoint;
      if (!ENDPOINTS.includes(endpoint)) continue;
      const ts = Number(cols[header.timestamp]);
      if (ts < t0) t0 = ts;
      samples.push({ ts, endpoint, status: Number(cols[header.status] || 0), durationMs: Number(cols[header.metric_value]) });
    } else if (metric === 'dropped_iterations') {
      dropped.push({ ts: Number(cols[header.timestamp]), value: Number(cols[header.metric_value]) });
    }
  }
  if (!Number.isFinite(t0)) t0 = 0;
  for (const s of samples) { s.t = (s.ts - t0) / 1000; delete s.ts; }
  for (const d of dropped) { d.t = (d.ts - t0) / 1000; delete d.ts; }
  return { samples, dropped };
}

function droppedBetween(dropped, fromSec, toSec) {
  return dropped.filter((d) => d.t >= fromSec && d.t < toSec).reduce((sum, d) => sum + d.value, 0);
}

function statsPerEndpoint(samples, fromSec, toSec) {
  const result = {};
  for (const endpoint of ENDPOINTS) {
    const s = windowStats(samples, { fromSec, toSec, endpoint });
    if (s.count > 0) result[endpoint] = s;
  }
  return result;
}

async function main() {
  const args = process.argv.slice(2);
  const runDir = args[0];
  if (!runDir) {
    console.error('Pemakaian: node scripts/analyze.js <runDir> [--baseline <folder run load>]');
    process.exit(2);
  }
  const baselineIdx = args.indexOf('--baseline');
  const baselineDir = baselineIdx >= 0 ? args[baselineIdx + 1] : null;

  const meta = readJson(path.join(runDir, 'meta.json'));
  const summary = readJson(path.join(runDir, 'summary.json'));
  const config = readJson(path.join(runDir, 'config.json'), null);
  const runId = (config && config.runId) || path.basename(path.resolve(runDir));

  const { samples, dropped } = await readSamples(path.join(runDir, 'raw.csv.gz'));
  const durationSec = samples.reduce((max, s) => Math.max(max, s.t), 0);

  const report = {
    runId,
    test: meta.test,
    mode: config ? config.mode : undefined,
    config,
    durationSec,
  };

  // Statistik keseluruhan (load: tanpa warm-up)
  const warmup = meta.test === 'load' ? (meta.params && meta.params.warmupSec) || 0 : 0;
  report.excludedWarmupSec = warmup || undefined;
  report.endpoints = statsPerEndpoint(samples, warmup, durationSec + 1e-9);

  // Counter custom dari summary k6
  report.counters = {};
  for (const name of COUNTERS) {
    const m = summary.metrics && summary.metrics[name];
    report.counters[name] = m && m.values ? m.values.count : 0;
  }
  const droppedMetric = summary.metrics && summary.metrics.dropped_iterations;
  report.droppedIterations = droppedMetric && droppedMetric.values ? droppedMetric.values.count : 0;

  // Offered vs served
  report.offered = meta.plannedIterations || {};
  report.served = {};
  for (const endpoint of ENDPOINTS) {
    report.served[endpoint] = samples.filter((s) => s.endpoint === endpoint && !isError(s.status)).length;
  }

  // Saturasi load generator
  const statsFile = path.join(runDir, 'docker-stats.jsonl');
  if (fs.existsSync(statsFile)) {
    const lines = fs.readFileSync(statsFile, 'utf8').split('\n').filter(Boolean).map((l) => {
      try { return JSON.parse(l.replace(/^﻿/, '')); } catch (err) { return null; }
    }).filter(Boolean);
    report.saturation = k6Saturation(lines);
  }

  if (meta.test === 'load') {
    report.baselineP95 = {
      availability: report.endpoints.availability ? report.endpoints.availability.p95 : null,
      order: report.endpoints.order ? report.endpoints.order.p95 : null,
    };
  }

  if (Array.isArray(meta.stairs) && meta.stairs.length > 0) {
    report.stairs = meta.stairs.map((stair) => {
      const all = windowStats(samples, { fromSec: stair.startSec, toSec: stair.endSec });
      const avail = windowStats(samples, { fromSec: stair.startSec, toSec: stair.endSec, endpoint: 'availability' });
      const order = windowStats(samples, { fromSec: stair.startSec, toSec: stair.endSec, endpoint: 'order' });
      return {
        orderRate: stair.orderRate,
        availRate: stair.availRate,
        p95Availability: avail.p95,
        p95Order: order.p95,
        errorRate: all.errorRate,
        successPerSec: order.successPerSec,
        dropped: droppedBetween(dropped, stair.startSec, stair.endSec),
        offered: (stair.orderRate + stair.availRate) * (stair.endSec - stair.startSec),
        hasData: all.count > 0,
      };
    }).filter((s) => s.hasData);
    const result = capacityFromStairs(report.stairs);
    report.capacity = result.capacity;
    report.capacityPassedAfterFailure = result.passedAfterFailure;
  }

  if (Array.isArray(meta.phases) && meta.phases.length > 0) {
    report.phases = meta.phases.map((p) => ({
      name: p.name,
      startSec: p.startSec,
      endSec: p.endSec,
      endpoints: statsPerEndpoint(samples, p.startSec, p.endSec),
      dropped: droppedBetween(dropped, p.startSec, p.endSec),
    }));
  }

  if (meta.spikeEndSec !== undefined) {
    report.spikeEndSec = meta.spikeEndSec;
    if (!baselineDir) {
      report.recovery = 'no-baseline';
    } else {
      const baseline = readJson(path.join(baselineDir, 'analysis.json'));
      if (!baseline.baselineP95) throw new Error(`${baselineDir} bukan hasil run load (tidak ada baselineP95)`);
      report.baselineFrom = baseline.runId;
      report.baselineP95 = baseline.baselineP95;
      report.recovery = recoveryTimeSec(samples, { spikeEndSec: meta.spikeEndSec, baselineP95: baseline.baselineP95 });
    }
  }

  const verifyFile = path.join(runDir, 'verify.txt');
  if (fs.existsSync(verifyFile)) report.verify = fs.readFileSync(verifyFile, 'utf8');

  fs.writeFileSync(path.join(runDir, 'analysis.json'), JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(runDir, 'analysis.md'), renderMarkdown(report) + '\n');
  console.log(`Analisis ditulis: ${path.join(runDir, 'analysis.md')}`);
  if (report.capacity !== undefined) console.log(`C = ${report.capacity} order/s`);
  if (typeof report.recovery === 'number' || report.recovery === null) console.log(`Recovery time: ${report.recovery === null ? 'tidak pulih' : `${report.recovery} detik`}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

// Fungsi analisis murni (tanpa I/O) untuk hasil k6 RushTix.
// Sampel: { t: detik relatif awal scenario, endpoint: 'availability'|'order', status, durationMs }

const SLO = { availabilityP95: 500, orderP95: 1000, errorRate: 0.01 };

function isError(status) {
  return status === 0 || status >= 500;
}

function isSuccess(sample) {
  return sample.endpoint === 'order' ? sample.status === 201 : sample.status === 200;
}

function percentile(values, p) {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1];
}

function windowStats(samples, { fromSec, toSec, endpoint } = {}) {
  const span = toSec - fromSec;
  const picked = samples.filter((s) => s.t >= fromSec && s.t < toSec && (!endpoint || s.endpoint === endpoint));
  const durations = picked.map((s) => s.durationMs);
  const errors = picked.filter((s) => isError(s.status)).length;
  const successes = picked.filter(isSuccess).length;
  return {
    count: picked.length,
    rps: span > 0 ? picked.length / span : 0,
    p50: percentile(durations, 50),
    p95: percentile(durations, 95),
    p99: percentile(durations, 99),
    errorRate: picked.length > 0 ? errors / picked.length : 0,
    successPerSec: span > 0 ? successes / span : 0,
  };
}

// Waktu (detik) dari spikeEndSec sampai sistem dianggap pulih: untuk setiap endpoint yang punya sampel
// di jendela [t - windowSec, t), p95 <= max(factor × baseline, baseline + minToleranceMs) dan
// errorRate <= maxErrorRate, bertahan sustainSec detik berturut-turut. null bila tidak pulih sebelum data habis.
// minToleranceMs mencegah "tidak pulih" palsu saat baseline hanya beberapa ms (selisih 4 ms = noise, bukan degradasi).
function recoveryTimeSec(samples, {
  spikeEndSec, baselineP95, factor = 1.2, minToleranceMs = 50, maxErrorRate = 0.01, windowSec = 10, sustainSec = 30,
}) {
  if (samples.length === 0) return null;
  const buckets = new Map(); // detik → sampel
  let lastSec = 0;
  for (const s of samples) {
    const sec = Math.floor(s.t);
    if (!buckets.has(sec)) buckets.set(sec, []);
    buckets.get(sec).push(s);
    if (sec > lastSec) lastSec = sec;
  }

  function healthy(t) {
    const byEndpoint = new Map();
    for (let sec = t - windowSec; sec < t; sec++) {
      for (const s of buckets.get(sec) || []) {
        if (!byEndpoint.has(s.endpoint)) byEndpoint.set(s.endpoint, []);
        byEndpoint.get(s.endpoint).push(s);
      }
    }
    if (byEndpoint.size === 0) return false;
    for (const [endpoint, list] of byEndpoint) {
      const errorRate = list.filter((s) => isError(s.status)).length / list.length;
      if (errorRate > maxErrorRate) return false;
      const baseline = baselineP95[endpoint];
      if (baseline !== undefined && baseline !== null) {
        const limit = Math.max(factor * baseline, baseline + minToleranceMs);
        if (percentile(list.map((s) => s.durationMs), 95) > limit) return false;
      }
    }
    return true;
  }

  const start = Math.ceil(spikeEndSec);
  let streakStart = null;
  for (let t = start; t <= lastSec + 1; t++) {
    if (healthy(t)) {
      if (streakStart === null) streakStart = t;
      // Jendela sehat pertama [streakStart - windowSec, streakStart) berarti latensi sudah normal sejak
      // streakStart - windowSec. Lebar jendela pengukuran tidak ikut dihitung sebagai waktu pemulihan.
      if (t - streakStart + 1 >= sustainSec) return Math.max(0, streakStart - windowSec - spikeEndSec);
    } else {
      streakStart = null;
    }
  }
  return null;
}

// C = laju beli anak tangga terakhir yang lolos SLO sebelum kegagalan pertama.
// Anak tangga dianggap gagal juga bila request yang tidak sempat dikirim (dropped) > maxDropRatio dari yang direncanakan.
// passedAfterFailure = ada anak tangga yang lolos setelah kegagalan (tanda gangguan lingkungan; hasil perlu dicurigai).
function capacityFromStairs(rows, slo = SLO, { maxDropRatio = 0.01 } = {}) {
  let capacity = null;
  let failed = false;
  let passedAfterFailure = false;
  for (const row of rows) {
    const dropRatio = row.offered > 0 ? (row.dropped || 0) / row.offered : 0;
    const ok = row.p95Availability < slo.availabilityP95 && row.p95Order < slo.orderP95
      && row.errorRate < slo.errorRate && dropRatio <= maxDropRatio;
    if (!ok) failed = true;
    else if (failed) passedAfterFailure = true;
    else capacity = row.orderRate;
  }
  return { capacity, passedAfterFailure };
}

function k6Saturation(lines, { container = 'rushtix-k6', limitPct = 540, consecutive = 3 } = {}) {
  let maxCpuPct = null;
  let streak = 0;
  let saturated = false;
  for (const line of lines) {
    if (line.Name !== container) continue;
    const cpu = parseFloat(String(line.CPUPerc).replace('%', ''));
    if (!Number.isFinite(cpu)) continue;
    if (maxCpuPct === null || cpu > maxCpuPct) maxCpuPct = cpu;
    streak = cpu >= limitPct ? streak + 1 : 0;
    if (streak >= consecutive) saturated = true;
  }
  return { maxCpuPct, saturated };
}

function parseExtraTags(raw) {
  const tags = {};
  if (!raw) return tags;
  for (const pair of raw.split('&')) {
    const idx = pair.indexOf('=');
    if (idx > 0) tags[pair.slice(0, idx)] = pair.slice(idx + 1);
  }
  return tags;
}

// ---------- Markdown ----------
const fmtMs = (v) => (Number.isFinite(v) ? `${v.toFixed(1)} ms` : '-');
const fmtPct = (v) => (Number.isFinite(v) ? `${(v * 100).toFixed(2)}%` : '-');
const fmtNum = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '-');

function endpointTable(endpoints) {
  const lines = ['| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |',
    '|---|---|---|---|---|---|---|---|'];
  for (const [name, s] of Object.entries(endpoints)) {
    lines.push(`| ${name} | ${s.count} | ${fmtNum(s.rps)} | ${fmtMs(s.p50)} | ${fmtMs(s.p95)} | ${fmtMs(s.p99)} | ${fmtPct(s.errorRate)} | ${fmtNum(s.successPerSec)} |`);
  }
  return lines.join('\n');
}

function renderMarkdown(r) {
  const out = [];
  out.push(`# Analisis ${r.runId}`, '');
  out.push(`- Tes: **${r.test}** · Mode: **${r.mode}** · Durasi data: ${fmtNum(r.durationSec, 0)} detik`);
  if (r.config) out.push(`- Konfigurasi: pool=${r.config.poolSize}, cacheMs=${r.config.cacheMs}, k6Env=${JSON.stringify(r.config.k6Env || {})}, k6 exit=${r.config.k6ExitCode}, commit=${r.config.gitCommit}`);
  if (r.saturation) {
    const s = r.saturation;
    out.push(`- CPU maksimum container k6: ${s.maxCpuPct === null ? '-' : `${s.maxCpuPct.toFixed(0)}%`} → ${s.saturated ? '**TIDAK VALID: load generator jenuh**' : 'valid (k6 tidak jenuh)'}`);
  }
  out.push('');

  out.push('## Statistik per endpoint', '');
  if (r.excludedWarmupSec) out.push(`(${r.excludedWarmupSec} detik pertama dibuang sebagai warm-up)`, '');
  out.push(endpointTable(r.endpoints), '');

  out.push('## Hasil pembelian (counter k6)', '');
  out.push('| Counter | Jumlah |', '|---|---|');
  for (const [k, v] of Object.entries(r.counters || {})) out.push(`| ${k} | ${v} |`);
  out.push('');

  out.push('## Beban ditawarkan vs terlayani', '');
  out.push('| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |', '|---|---|---|---|');
  for (const endpoint of Object.keys(r.offered || {})) {
    const offered = r.offered[endpoint];
    const served = (r.served || {})[endpoint] || 0;
    const missed = offered > 0 ? Math.max(0, offered - served) : 0;
    out.push(`| ${endpoint} | ${offered} | ${served} | ${missed} (${offered > 0 ? fmtPct(missed / offered) : '-'}) |`);
  }
  out.push('', `dropped_iterations (permintaan yang tidak sempat dikirim k6): **${r.droppedIterations || 0}**`, '');

  if (r.baselineP95) {
    out.push('## Baseline', '', `p95 baseline: availability ${fmtMs(r.baselineP95.availability)}, order ${fmtMs(r.baselineP95.order)}`, '');
  }

  if (r.stairs) {
    out.push('## Anak tangga kapasitas', '');
    out.push('| Laju beli (order/s) | Laju cek kuota (req/s) | p95 cek kuota | p95 beli | Error | Beli sukses/detik | Dropped |', '|---|---|---|---|---|---|---|');
    for (const s of r.stairs) {
      out.push(`| ${s.orderRate} | ${s.availRate} | ${fmtMs(s.p95Availability)} | ${fmtMs(s.p95Order)} | ${fmtPct(s.errorRate)} | ${fmtNum(s.successPerSec)} | ${s.dropped} |`);
    }
    out.push('', `**C = ${r.capacity === null ? 'tidak ada (anak tangga pertama sudah gagal)' : `${r.capacity} order/s`}** (anak tangga terakhir sebelum kegagalan pertama yang memenuhi: p95 cek kuota < 500 ms, p95 beli < 1000 ms, error < 1%, dropped ≤ 1% dari request yang direncanakan)`, '');
    if (r.capacityPassedAfterFailure) {
      out.push('> **Peringatan:** ada anak tangga yang lolos SETELAH anak tangga yang gagal. Ini tidak wajar untuk beban yang naik terus dan biasanya tanda gangguan lingkungan. Hasil run ini perlu dicurigai.', '');
    }
  }

  if (r.phases) {
    out.push('## Per fase', '');
    out.push('| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |', '|---|---|---|---|---|---|---|---|');
    for (const p of r.phases) {
      for (const [endpoint, s] of Object.entries(p.endpoints)) {
        out.push(`| ${p.name} | ${p.startSec}–${p.endSec} | ${endpoint} | ${fmtNum(s.rps)} | ${fmtMs(s.p95)} | ${fmtPct(s.errorRate)} | ${fmtNum(s.successPerSec)} | ${p.dropped} |`);
      }
    }
    out.push('');
  }

  if (r.recovery !== undefined) {
    out.push('## Recovery time', '');
    if (r.recovery === 'no-baseline') out.push('Baseline tidak diberikan (`--baseline <folder run load>`), recovery time tidak dihitung.');
    else if (r.recovery === null) out.push('**Tidak pulih** sampai data berakhir (p95 ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1% selama 30 detik tidak tercapai).');
    else out.push(`**${r.recovery} detik** setelah lonjakan berakhir (detik ke-${r.spikeEndSec}): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.`);
    out.push('');
  }

  if (r.verify) {
    out.push('## Verifikasi PostgreSQL', '', '```', r.verify.trim(), '```', '');
  }
  return out.join('\n');
}

module.exports = {
  SLO, isError, percentile, windowStats, recoveryTimeSec, capacityFromStairs, k6Saturation, parseExtraTags, renderMarkdown,
};

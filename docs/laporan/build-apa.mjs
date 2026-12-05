// Laporan format APA 7 (student paper) dari Markdown → HTML siap cetak A4.
// Pemakaian: node build-apa.mjs <input.md> <output.html>
// Konvensi di Markdown:
//   <!-- table:id | Judul Tabel -->      → "Tabel N" (tebal) + judul (miring), letakkan tepat sebelum tabel
//   <!-- note: teks -->                  → "Catatan. teks" di bawah tabel/gambar
//   <!-- figure:id:chart | Judul | Catatan --> → "Gambar N" + judul + grafik SVG + catatan
//   {tab:id} / {fig:id}                  → "Tabel N" / "Gambar N" di dalam teks
//   <!-- pagebreak -->                   → halaman baru
import fs from 'node:fs';
import { marked } from 'marked';

const [, , input, output] = process.argv;
let md = fs.readFileSync(input, 'utf8').replace(/\r\n/g, '\n');

// ---------------- grafik ----------------
const C = { blue: '#1f4e9c', orange: '#d1495b', green: '#2a8c5f', grey: '#8f97a6', purple: '#7a4fb0', text: '#222', soft: '#555', grid: '#e1e1e1' };
const fmt = (v, d = 0) => Number(v).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const svgOpen = (W, H) => `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif">`;

function profileChart({ maxT, maxR, phases, series, labels = [], yTicks, xTicks, yTitle, xTitle }) {
  const W = 640, H = 290, L = 58, R = 620, T = 38, B = 222;
  const x = (t) => L + (t * (R - L)) / maxT;
  const y = (r) => B - (r * (B - T)) / maxR;
  let s = svgOpen(W, H);
  for (const [a, b, name, fill] of phases) {
    s += `<rect x="${x(a)}" y="${T - 22}" width="${x(b) - x(a)}" height="${B - T + 22}" fill="${fill}"/>`;
    s += `<text x="${(x(a) + x(b)) / 2}" y="${T - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="${C.text}">${name}</text>`;
  }
  for (const r of yTicks) {
    s += `<line x1="${L}" x2="${R}" y1="${y(r)}" y2="${y(r)}" stroke="${C.grid}" stroke-width="0.8"/>`;
    s += `<text x="${L - 6}" y="${y(r) + 3.5}" text-anchor="end" font-size="9" fill="${C.soft}">${fmt(r)}</text>`;
  }
  s += `<line x1="${L}" x2="${R}" y1="${B}" y2="${B}" stroke="${C.grey}"/>`;
  for (const [t, lab] of xTicks) s += `<text x="${x(t)}" y="${B + 14}" text-anchor="middle" font-size="9" fill="${C.soft}">${lab}</text>`;
  s += `<text x="${(L + R) / 2}" y="${B + 30}" text-anchor="middle" font-size="9.5" fill="${C.text}">${xTitle}</text>`;
  s += `<text x="14" y="${(T + B) / 2}" text-anchor="middle" font-size="9.5" fill="${C.text}" transform="rotate(-90 14 ${(T + B) / 2})">${yTitle}</text>`;
  for (const se of series) {
    s += `<polyline points="${se.points.map(([t, r]) => `${x(t)},${y(r)}`).join(' ')}" fill="none" stroke="${se.color}" stroke-width="2.2" stroke-linejoin="round"/>`;
  }
  for (const lb of labels) {
    s += `<text x="${x(lb.t)}" y="${y(lb.r) + (lb.dy ?? 4)}" font-size="9" fill="${lb.color}" text-anchor="${lb.anchor || 'start'}">${lb.text}</text>`;
  }
  let lx = L + 6;
  for (const se of series) {
    s += `<rect x="${lx}" y="${H - 14}" width="12" height="3" fill="${se.color}"/><text x="${lx + 16}" y="${H - 10}" font-size="9" fill="${C.text}">${se.name}</text>`;
    lx += 170;
  }
  return s + '</svg>';
}

function lineChart({ xs, series, yMax, yTicks, ref, xTitle, yTitle, yFmt = (v) => fmt(v), refLeft = false }) {
  const W = 640, H = 285, L = 62, R = 615, T = 18, B = 222;
  const x = (i) => L + (i * (R - L)) / (xs.length - 1);
  const y = (v) => B - (Math.min(v, yMax) * (B - T)) / yMax;
  let s = svgOpen(W, H);
  for (const v of yTicks) {
    s += `<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}" stroke-width="0.8"/>`;
    s += `<text x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end" font-size="9" fill="${C.soft}">${yFmt(v)}</text>`;
  }
  if (ref) {
    s += `<line x1="${L}" x2="${R}" y1="${y(ref.value)}" y2="${y(ref.value)}" stroke="${C.text}" stroke-width="1.1" stroke-dasharray="5 4"/>`;
    s += `<text x="${refLeft ? L + 6 : R - 4}" y="${y(ref.value) - 5}" text-anchor="${refLeft ? 'start' : 'end'}" font-size="9" fill="${C.text}">${ref.label}</text>`;
  }
  s += `<line x1="${L}" x2="${R}" y1="${B}" y2="${B}" stroke="${C.grey}"/>`;
  xs.forEach((v, i) => { s += `<text x="${x(i)}" y="${B + 14}" text-anchor="middle" font-size="9" fill="${C.soft}">${typeof v === 'number' ? fmt(v) : v}</text>`; });
  s += `<text x="${(L + R) / 2}" y="${B + 30}" text-anchor="middle" font-size="9.5" fill="${C.text}">${xTitle}</text>`;
  s += `<text x="14" y="${(T + B) / 2}" text-anchor="middle" font-size="9.5" fill="${C.text}" transform="rotate(-90 14 ${(T + B) / 2})">${yTitle}</text>`;
  for (const se of series) {
    s += `<polyline points="${se.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="${se.color}" stroke-width="2" stroke-linejoin="round"${se.dash ? ' stroke-dasharray="6 3"' : ''}/>`;
    se.values.forEach((v, i) => { s += `<circle cx="${x(i)}" cy="${y(v)}" r="2.6" fill="${se.color}"/>`; });
  }
  let lx = L + 6;
  for (const se of series) {
    s += `<rect x="${lx}" y="${H - 14}" width="12" height="3" fill="${se.color}"/><text x="${lx + 16}" y="${H - 10}" font-size="9" fill="${C.text}">${se.name}</text>`;
    lx += se.legendW || 130;
  }
  return s + '</svg>';
}

function barChart({ rows, max, ref, unitFmt, labelW = 230 }) {
  const W = 640, rowH = 26, L = labelW, R = 560, T = 10;
  const H = T + rows.length * rowH + (ref ? 22 : 8);
  const x = (v) => L + (Math.min(v, max) * (R - L)) / max;
  let s = svgOpen(W, H);
  rows.forEach((row, i) => {
    const yy = T + i * rowH;
    s += `<text x="${L - 8}" y="${yy + 15}" text-anchor="end" font-size="9.5" fill="${C.text}">${row.label}</text>`;
    s += `<rect x="${L}" y="${yy + 4}" width="${Math.max(1.5, x(row.value) - L)}" height="15" fill="${row.color}"/>`;
    s += `<text x="${x(row.value) + 6}" y="${yy + 15}" font-size="9.5" font-weight="700" fill="${C.text}">${unitFmt(row.value)}</text>`;
  });
  if (ref) {
    const yb = T + rows.length * rowH;
    s += `<line x1="${x(ref.value)}" x2="${x(ref.value)}" y1="${T}" y2="${yb}" stroke="${C.text}" stroke-width="1.1" stroke-dasharray="5 4"/>`;
    s += `<text x="${x(ref.value)}" y="${yb + 14}" text-anchor="middle" font-size="9" fill="${C.text}">${ref.label}</text>`;
  }
  return s + '</svg>';
}

function stackedChart({ rows, legend }) {
  const W = 640, rowH = 28, L = 130, R = 610, T = 10;
  const H = T + rows.length * rowH + 26;
  let s = svgOpen(W, H);
  rows.forEach((row, i) => {
    const yy = T + i * rowH;
    s += `<text x="${L - 8}" y="${yy + 16}" text-anchor="end" font-size="9.5" fill="${C.text}">${row.label}</text>`;
    let acc = 0;
    for (const p of row.parts) {
      const x0 = L + (acc * (R - L)) / 100;
      const w = (p.value * (R - L)) / 100;
      s += `<rect x="${x0}" y="${yy + 4}" width="${w}" height="17" fill="${p.color}"/>`;
      if (w > 40) s += `<text x="${x0 + w / 2}" y="${yy + 16}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">${fmt(p.value, 1)}%</text>`;
      acc += p.value;
    }
  });
  let lx = L;
  for (const [name, color] of legend) {
    s += `<rect x="${lx}" y="${H - 14}" width="12" height="8" fill="${color}"/><text x="${lx + 16}" y="${H - 7}" font-size="9" fill="${C.text}">${name}</text>`;
    lx += 230;
  }
  return s + '</svg>';
}

const ms = (v) => (v >= 1000 ? `${fmt(v / 1000, 2)} s` : `${fmt(v, v < 10 ? 1 : 0)} ms`);

const charts = {
  'spike-profile': () => profileChart({
    maxT: 605, maxR: 1600,
    phases: [[0, 120, 'Normal', '#f4f4f4'], [120, 240, 'Pra-buka', '#eaf0f9'], [240, 300, 'Buka', '#fbe9eb'], [300, 605, 'Pemulihan', '#edf6f0']],
    series: [
      { name: 'Cek kuota (GET)', color: C.blue, points: [[0, 20], [120, 20], [150, 1500], [300, 1500], [305, 20], [605, 20]] },
      { name: 'Pembelian (POST)', color: C.orange, points: [[0, 0], [120, 0], [120, 10], [239, 10], [240, 0], [250, 900], [300, 900], [305, 5], [605, 5]] },
    ],
    labels: [
      { t: 310, r: 1500, text: '5 × C = 1.500 req/detik', color: C.blue },
      { t: 310, r: 900, text: '← 3 × C = 900 order/detik', color: C.orange },
      { t: 180, r: 10, dy: -6, text: 'pembelian dini 10/detik (403)', color: C.orange, anchor: 'middle' },
    ],
    yTicks: [0, 500, 1000, 1500],
    xTicks: [[0, '0'], [120, '120'], [240, '240'], [300, '300'], [605, '605']],
    yTitle: 'laju kedatangan (request/detik)', xTitle: 'waktu sejak skenario dimulai (detik)',
  }),

  'capacity-p95': () => lineChart({
    xs: [50, 100, 150, 200, 250, 300, 350, 400, 450, 500],
    series: [
      { name: 'Ulangan 1', color: C.blue, values: [4.5, 3.8, 4.2, 4.4, 6.5, 863.4, 1138.0, 1205.7, 1197.3, 1686.7] },
      { name: 'Ulangan 2', color: C.green, values: [4.7, 3.7, 4.1, 4.4, 7.1, 41.4, 1472.3, 1114.5, 1199.8, 1459.1], dash: true },
      { name: 'Ulangan 3', color: C.purple, values: [4.3, 3.7, 4.1, 4.2, 21.5, 31.8, 977.5, 1088.5, 1187.5, 1317.8] },
    ],
    yMax: 1800, yTicks: [0, 500, 1000, 1500],
    ref: { value: 1000, label: 'SLO p95 pembelian = 1.000 ms' }, refLeft: true,
    xTitle: 'laju pembelian (order/detik); laju cek kuota = 4 × laju pembelian', yTitle: 'p95 pembelian (ms)',
  }),

  'stress-p95': () => barChart({
    rows: [
      { label: 'Naik (0–240 detik)', value: 1024.4, color: C.grey },
      { label: 'Tahan 1,5 × C (240–540 detik)', value: 1380.7, color: C.orange },
      { label: 'Turun (540–570 detik)', value: 5811.4, color: '#9e2a2b' },
      { label: 'Pemulihan (570–870 detik)', value: 7.6, color: C.green },
      { label: 'Baseline (uji load)', value: 8.7, color: C.blue },
    ],
    max: 6500, unitFmt: ms,
    ref: { value: 1000, label: 'SLO 1.000 ms' },
  }),

  'spike-served': () => stackedChart({
    rows: [
      { label: 'Ulangan 1 (3 × C)', parts: [{ value: 59.7, color: C.green }, { value: 40.3, color: C.orange }] },
      { label: 'Ulangan 2 (3 × C)', parts: [{ value: 48.7, color: C.green }, { value: 51.3, color: C.orange }] },
      { label: 'Ulangan 3 (3 × C)', parts: [{ value: 49.5, color: C.green }, { value: 50.5, color: C.orange }] },
      { label: 'Varian 4 × C', parts: [{ value: 25.5, color: C.green }, { value: 74.5, color: C.orange }] },
    ],
    legend: [['pembelian sukses (201)', C.green], ['tidak terlayani (dropped + timeout)', C.orange]],
  }),

  'quota-sold': () => barChart({
    rows: [
      { label: 'naive — ulangan 1', value: 522, color: C.orange },
      { label: 'naive — ulangan 2', value: 520, color: C.orange },
      { label: 'naive — ulangan 3', value: 523, color: C.orange },
      { label: 'safe — ulangan 1', value: 100, color: C.green },
      { label: 'safe — ulangan 2', value: 100, color: C.green },
      { label: 'safe — ulangan 3', value: 100, color: C.green },
    ],
    max: 560, unitFmt: (v) => `${fmt(v)} pesanan`, labelW: 170,
    ref: { value: 100, label: 'kuota = 100 kursi' },
  }),

  'tuning-preopen': () => barChart({
    rows: [
      { label: 'Tanpa cache — spike ulangan 1', value: 929.6, color: C.orange },
      { label: 'Tanpa cache — spike ulangan 2', value: 969.5, color: C.orange },
      { label: 'Tanpa cache — spike ulangan 3', value: 1082.5, color: C.orange },
      { label: 'Tanpa cache — run malam (001712)', value: 10.4, color: C.grey },
      { label: 'Cache 1 detik — run 233601', value: 4.7, color: C.green },
      { label: 'Cache 1 detik — run 002750', value: 1.6, color: C.green },
    ],
    max: 1200, unitFmt: ms,
    ref: { value: 500, label: 'SLO p95 cek kuota = 500 ms' },
  }),

  'soak-p95': () => lineChart({
    xs: ['0', '5', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'],
    series: [
      { name: 'p95 pembelian', color: C.orange, values: [10, 10, 2.543, 1.716, 1.617, 1.863, 1.496, 1.698, 2.046, 1.516, 1.662, 10] },
      { name: 'p95 cek kuota', color: C.blue, values: [9.989, 9.993, 1.809, 1.612, 1.557, 1.579, 1.424, 1.468, 1.796, 1.479, 1.585, 3.911], dash: true },
    ],
    yMax: 11, yTicks: [0, 2, 4, 6, 8, 10], yFmt: (v) => fmt(v),
    ref: { value: 1, label: 'SLO p95 pembelian = 1 detik' }, refLeft: true,
    xTitle: 'awal blok 5 menit (menit ke-)', yTitle: 'p95 (detik)',
  }),

  'soak-memory': () => lineChart({
    xs: ['0', '5', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'],
    series: [{ name: 'Memori container aplikasi (MiB)', color: C.blue, values: [131, 139, 138, 136, 134, 132, 130, 129, 135, 141, 140, 136], legendW: 220 }],
    yMax: 560, yTicks: [0, 100, 200, 300, 400, 500],
    ref: { value: 512, label: 'batas memori container = 512 MiB' },
    xTitle: 'awal blok 5 menit (menit ke-)', yTitle: 'memori (MiB)',
  }),

  'soak-cpu': () => barChart({
    rows: [
      { label: 'Soak, menit 10–55 (kontainer lain 45–65% CPU)', value: 97, color: C.orange },
      { label: 'Soak, menit 58 (kontainer lain ±25% CPU)', value: 60, color: C.green },
      { label: 'Run 3, 1.000 req/detik (kontainer lain ±30% CPU)', value: 65, color: C.blue },
    ],
    max: 110, unitFmt: (v) => `${fmt(v)}%`, labelW: 290,
    ref: { value: 100, label: 'batas 1 CPU' },
  }),
};

// ---------------- penomoran tabel/gambar ----------------
const ids = { tab: new Map(), fig: new Map() };
for (const m of md.matchAll(/<!--\s*(table|figure):([a-z0-9-]+)/g)) {
  const kind = m[1] === 'table' ? 'tab' : 'fig';
  if (ids[kind].has(m[2])) throw new Error(`id ganda: ${m[2]}`);
  ids[kind].set(m[2], ids[kind].size + 1);
}
md = md.replace(/\{(tab|fig):([a-z0-9-]+)\}/g, (all, kind, id) => {
  const n = ids[kind].get(id);
  if (!n) throw new Error(`rujukan tidak dikenal: ${all}`);
  return `${kind === 'tab' ? 'Tabel' : 'Gambar'} ${n}`;
});
const inl = (t) => marked.parseInline(t.trim());
md = md.replace(/<!--\s*table:([a-z0-9-]+)\s*\|\s*([\s\S]*?)-->/g, (all, id, title) =>
  `<div class="tcap"><p class="cnum">Tabel ${ids.tab.get(id)}</p><p class="ctitle">${inl(title)}</p></div>\n`);
md = md.replace(/<!--\s*note:\s*([\s\S]*?)-->/g, (all, text) => `<p class="cnote"><em>Catatan.</em> ${inl(text)}</p>\n`);
md = md.replace(/<!--\s*figure:([a-z0-9-]+):([a-z0-9-]+)\s*\|\s*([\s\S]*?)\|\s*([\s\S]*?)-->/g, (all, id, chart, title, note) => {
  if (!charts[chart]) throw new Error(`grafik tidak dikenal: ${chart}`);
  return `<figure class="apa"><p class="cnum">Gambar ${ids.fig.get(id)}</p><p class="ctitle">${inl(title)}</p>${charts[chart]()}<p class="cnote"><em>Catatan.</em> ${inl(note)}</p></figure>\n`;
});
md = md.replace(/<!--\s*pagebreak\s*-->/g, '<div class="pagebreak"></div>\n');

marked.setOptions({ gfm: true });
let html = marked.parse(md);
// Lampiran & referensi: tabel pendek dibiarkan utuh
const title = (md.match(/<p class="papertitle">([\s\S]*?)<\/p>/) || [, 'Laporan'])[1].replace(/<[^>]+>/g, '');

const css = `
@page { size: A4; margin: 2.54cm;
  @top-right { content: counter(page); font: 12pt "Times New Roman", serif; color: #000; } }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: "Times New Roman", Times, serif; font-size: 12pt; line-height: 2; color: #000; margin: 0; }
p { margin: 0; text-indent: 1.27cm; text-align: left; orphans: 2; widows: 2; }
h1, h2, h3 { font-size: 12pt; line-height: 2; margin: 0; break-after: avoid; page-break-after: avoid; }
h1 { text-align: center; font-weight: 700; }
h2 { text-align: left; font-weight: 700; }
h3 { text-align: left; font-weight: 700; font-style: italic; }
.pagebreak { break-after: page; height: 0; }
.titlepage { text-align: center; padding-top: 4.2cm; }
.titlepage p { text-indent: 0; text-align: center; }
.titlepage .t-title { margin-bottom: 24pt; }
.fill { background: #fff3b0; }
.papertitle { text-align: center; text-indent: 0; font-weight: 700; }
.noindent, .abstract p { text-indent: 0; }
.keywords { text-indent: 1.27cm !important; }
ul, ol { margin: 0; padding-left: 1.27cm; }
li { margin: 0; }
li p { text-indent: 0; }
.tcap { break-inside: avoid; break-after: avoid; page-break-after: avoid; margin-top: 12pt; }
.cnum { text-indent: 0; font-weight: 700; line-height: 2; }
.ctitle { text-indent: 0; font-style: italic; line-height: 2; }
.ctitle em { font-style: normal; }
.cnote { text-indent: 0; font-size: 10.5pt; line-height: 1.4; margin: 4pt 0 14pt; }
table { width: 100%; border-collapse: collapse; font-size: 10.5pt; line-height: 1.3; margin: 2pt 0 0;
  border-top: 1.2px solid #000; border-bottom: 1.2px solid #000; }
thead { display: table-header-group; }
thead th { border-bottom: 0.8px solid #000; }
tr { break-inside: avoid; }
th { font-weight: 700; text-align: left; vertical-align: bottom; }
th, td { padding: 4pt 6pt; vertical-align: top; }
table + p, table + ul { margin-top: 12pt; }
figure.apa { margin: 12pt 0 0; break-inside: avoid; }
figure.apa svg { display: block; margin: 4pt 0; }
code { font-family: Consolas, "Courier New", monospace; font-size: 10pt; }
pre { font-family: Consolas, "Courier New", monospace; font-size: 10pt; line-height: 1.35; margin: 6pt 0 12pt 1.27cm;
  white-space: pre-wrap; break-inside: avoid; }
pre code { font-size: 10pt; }
.refs p { text-indent: -1.27cm; padding-left: 1.27cm; }
.refs a, .refs { word-break: break-word; }
a { color: #000; text-decoration: none; }
.appendix-label { text-align: center; text-indent: 0; font-weight: 700; }
`;

const doc = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>
${html}</body></html>`;
fs.writeFileSync(output, doc);
console.log(`HTML: ${output} · tabel ${ids.tab.size} · gambar ${ids.fig.size}`);

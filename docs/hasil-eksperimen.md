# Hasil Eksperimen RushTix

Tanggal pengujian: 3–4 Desember 2026 (Run 9 soak: 4 Desember malam) · Lingkungan: laptop Windows 11 (Intel Core 5 210H, RAM 16 GB), Docker Desktop.
Aplikasi dibatasi **1 CPU / 512 MB**, PostgreSQL **2 CPU / 1 GB**, k6 maksimal **6 CPU / 2.000 VU**.
Semua angka diambil dari `results/<runId>/analysis.md` (setiap angka menyebut runId-nya).

SLO: p95 cek kuota < 500 ms, p95 beli < 1.000 ms, error (5xx + timeout) < 1%.
403 (belum dibuka) dan 409 (kuota habis/sudah membeli) bukan error.

## Ringkasan jawaban pertanyaan penelitian

| # | Pertanyaan | Jawaban (angka terukur) |
|---|---|---|
| Q1 | Berapa request per detik yang bisa ditangani sebelum melambat/gagal? | **C = 300 order/detik** (median 3 run: 250, 300, 300), setara **±1.500 request/detik** termasuk cek kuota. Di atas itu p95 melompat dari puluhan ms ke **±1 detik** dalam satu anak tangga. Bottleneck: **CPU satu proses Node.js** (mentok 1,00 core). |
| Q2 | Bagaimana perilakunya saat lonjakan? | Saat penjualan dibuka (3× C), p95 beli **2,3–5,0 detik** dan **40–51% percobaan beli tidak terlayani** (4 dari 4 run tanpa cache). Pada 4× C muncul **3.760 timeout** (>10 detik). Tidak ada error 5xx: sistem **mengantre**, tidak menolak. Fase **pra-buka** melanggar SLO di 3 run pagi (p95 cek kuota 930–1.083 ms), tetapi tidak pada run malam (10 ms). Temuan pra-buka ini **dipengaruhi kondisi lingkungan**, bukan temuan yang kokoh. |
| Q3 | Berapa lama pulih setelah lonjakan? | Spike 3× C (Run 5, 3 ulangan): **9 / 69 / 150 detik → median 69 detik**, variasinya besar. Stress (1,5× C ditahan 5 menit): **18 detik**. Spike 4× C: **85 detik**. Run spike malam (`001712`, volume baru): 5 detik. Recovery dihitung sejak lonjakan berakhir sampai latensi kembali normal. |
| Q4 | Apakah kuota tetap benar di bawah konkurensi tinggi? | Mode **naive**: **520–523 tiket terjual untuk 100 kursi** dan 20–23 user membeli ganda (3/3 run FAIL). Mode **safe**: **tepat 100** tiket, 0 duplikat (3/3 run PASS). Varian 1.000 kursi: naive 4.202 terjual (FAIL), safe tepat 1.000 (PASS). **Temuan paling kokoh**: tidak bergantung pada kecepatan lingkungan. |

### Seberapa kokoh setiap temuan

| Temuan | Status | Alasan |
|---|---|---|
| Overselling & beli ganda di mode naive, tepat di mode safe | **Kokoh** | 8/8 run konsisten, ini soal kebenaran data, bukan kecepatan |
| Kapasitas ±300 order/s, bottleneck CPU Node | **Kokoh** (pagi) | 3/3 run pagi konsisten + bukti CPU 1,00 core dari Prometheus |
| Saat buka 3× C: lambat (detik) dan ±40–51% beli tidak terlayani, tanpa 5xx | **Kokoh** | 4/4 run spike tanpa cache |
| Recovery time spike | **Variasi besar** (5–150 dtk) | Bergantung panjang antrean sisa dan gangguan I/O |
| Pra-buka saja sudah melanggar SLO | **Tidak kokoh** | 3 run pagi ya, 1 run malam tidak |
| Cache mempercepat cek kuota | **Kokoh** | p95 1,6–4,7 ms di semua run dengan cache |
| Cache menaikkan kapasitas pembelian | **Belum bisa disimpulkan** | Tertutup macetnya I/O lingkungan (lihat Run 8) |
| Tidak ada memory leak / degradasi selama 1 jam | **Kokoh** | RAM app datar 128–147 MiB, p95 menit 10–50 datar, data konsisten (Run 9) |
| Latensi soak (p95 beli 4,8 dtk pada 65% C) | **Tidak sah** | CPU host direbut container lain; saat container itu tenang, p95 beli 6 ms (Run 9) |

## Detail per run

### Run 1 — Smoke · `20261203-213614_smoke_safe`
7/7 check lolos (health, cek kuota, 403 sebelum buka, 201 setelah buka, 409 beli ganda, 404 email tak dikenal). Threshold PASS.

### Run 2 — Load / baseline · `20261203-213632_load_safe`
20 cek kuota/detik + 5 beli/detik selama 5 menit (1 menit pertama dibuang sebagai warm-up).

| Endpoint | p50 | p95 | p99 | Error |
|---|---|---|---|---|
| Cek kuota | 1,6 ms | **2,3 ms** | 2,7 ms | 0% |
| Beli | 6,8 ms | **8,7 ms** | 16,2 ms | 0% |

1.500/1.500 pembelian sukses. CPU k6 maksimal 7% (valid). p95 di atas menjadi **baseline** recovery time.

### Run 3 — Capacity (breakpoint) · 3 ulangan

| Laju beli (cek kuota 4×) | p95 beli: `214150` | `215408` | `220612` |
|---|---|---|---|
| 200/s (+800/s) | 4,4 ms | 4,4 ms | 4,2 ms |
| 250/s (+1.000/s) | 6,5 ms | 7,1 ms | 21,5 ms |
| 300/s (+1.200/s) | **863 ms** | 41 ms | 32 ms |
| 350/s (+1.400/s) | 1.138 ms | **1.472 ms** | **978 ms** |
| 500/s (+2.000/s) | 1.687 ms | 1.459 ms | 1.318 ms |
| **C** | **250** | **300** | **300** |

Tidak ada satu pun error 5xx atau timeout. Di atas C, k6 tidak sempat mengirim sebagian request
(*dropped iterations* 3.716 → 70.904 per anak tangga) karena semua VU sedang menunggu respons yang lambat.
CPU k6 maksimal ±200% dari batas 600% (valid).

**Bottleneck (Prometheus, run `220612`):** CPU aplikasi naik 0,69 → 0,94 core hingga 300 order/s, lalu **mentok 1,00 core**
(batas container) mulai ±320 order/s. Pada saat yang sama antrean pool database melonjak **0 → ±1.300 request**
(pool berisi 10 koneksi). Event loop lag p99 maksimal 102 ms. Bottleneck utama: **CPU satu proses Node.js**;
antrean pool adalah gejala lanjutan.

### Run 4 — Stress · `20261203-221832_stress_safe` (C = 300)
Naik ke 1,5× C (450 beli/s + 1.800 cek/s), **ditahan 5 menit**, turun ke 0,2× C, diamati 5 menit.

| Fase | p95 cek kuota | p95 beli | Beli sukses/detik | Error |
|---|---|---|---|---|
| Naik (0–240 dtk) | 994 ms | 1.024 ms | 184,5 | 0% |
| **Tahan di atas batas** (240–540) | **1.268 ms** | **1.381 ms** | 439,8 | 0% |
| Turun (540–570) | 5.531 ms | 5.811 ms | 247,9 | 0% |
| Pemulihan (570–870) | 3,5 ms | 7,6 ms | 59,9 | 0% |

**Recovery time: 18 detik.** Cara sistem gagal: **melambat** (antrean), bukan crash dan bukan error 5xx.
Lonjakan p95 justru terjadi di fase "turun" (5,5 detik), yaitu saat antrean yang menumpuk sedang dikosongkan.
4.031 dari 205.650 percobaan beli (1,96%) tidak terlayani.

### Run 5 — Spike pola konser · C = 300, puncak 3× C = 900 beli/detik

| Fase | Meniru | `223325` | `224352` | `225416` |
|---|---|---|---|---|
| Normal: p95 cek kuota | hari biasa | 2,9 ms | 2,7 ms | 2,6 ms |
| **Pra-buka: p95 cek kuota** (target 1.500/s) | BookMyShow/Coldplay | **930 ms** | **970 ms** | **1.083 ms** |
| Buka: p95 beli | Ticketmaster/Oasis | 2.908 ms | 2.909 ms | 4.965 ms |
| Percobaan beli saat buka | | 53.263 | 53.263 | 53.263 |
| Beli sukses | | 31.815 (59,7%) | 25.940 (48,7%) | 26.391 (49,5%) |
| **Tidak terlayani** | fans gagal masuk | **40,3%** | **51,3%** | **50,5%** |
| Beli terlalu dini (403) | | 1.190 | 1.191 | 1.191 |
| Error 5xx / timeout | | 0 / 0 | 0 / 0 | 0 / 1 |
| **Recovery time** | | **9 dtk** | **69 dtk** | **150 dtk** |

Median recovery: **69 detik**. Variasinya besar karena bergantung pada panjang antrean yang tersisa saat lonjakan berakhir.

**Varian 4× C** (`20261203-230444_spike_safe_x4`, 1.200 beli/detik): p95 beli saat buka **9.999 ms**
(menyentuh batas timeout 10 detik), **3.760 timeout**, error beli 5,66% saat buka.
Hanya **25,5%** percobaan beli yang sukses (74,5% tidak terlayani). Recovery 85 detik.

### Run 6–7 — Quota (integritas data) · 100 kursi, 500 pembeli unik + 50 percobaan beli kedua serentak

| Run | Mode | Order tercatat | Melebihi kuota | User beli ganda | `sold` = jumlah order? | Verifikasi |
|---|---|---|---|---|---|---|
| `231534` | naive | 522 | 422 | 22 | tidak | **FAIL** |
| `231557` | naive | 520 | 420 | 20 | tidak | **FAIL** |
| `231619` | naive | 523 | 423 | 23 | tidak | **FAIL** |
| `231656` | safe | 100 | 0 | 0 | ya | **PASS** |
| `231717` | safe | 100 | 0 | 0 | ya | **PASS** |
| `231738` | safe | 100 | 0 | 0 | ya | **PASS** |
| `231641` (1.000 kursi, 10.000 pembeli) | naive | 4.202 | 3.202 | 0 | tidak | **FAIL** |
| `231759` (1.000 kursi, 10.000 pembeli) | safe | 1.000 | 0 | 0 | ya | **PASS** |

Mode naive tidak memakai delay buatan. Overselling murni muncul dari pola *check-then-act* tanpa transaksi.
Kolom `sold` di mode naive juga tidak cocok dengan jumlah order (*lost update*). Di semua run kuota: 0 error 5xx, 0 timeout.

### Run 8 — Scalability / tuning (cache cek kuota 1 detik)

**Percobaan pertama TIDAK SAH** (`231837_capacity_safe_tuned`, `233601_spike_safe_tuned`).
Hasilnya ekstrem (p95 beli ±10 detik bahkan di 50 order/s). Investigasi A/B/A membuktikan penyebabnya **bukan cache**
(rincian: `CHANGELOG_FIXES.md` Fix #3, folder `*_diagcache`, `*_diagnocache`, `*_diagcache2`, `*_diagfresh`).
Dugaan awal "volume database melambat" kemudian terbantah: penyebab sebenarnya adalah **disk VM Docker yang macet secara
intermiten** (lihat di bawah). Run 8 diulang berpasangan, semuanya dengan volume database baru (`-FreshDb`).

**Run ulang berpasangan (semua `-FreshDb`) — hasil TIDAK MEYAKINKAN:**

| Run | Cache | Hasil |
|---|---|---|
| `20261203-235902_capacity_safe_before` | 0 | Macet di anak tangga **pertama** (50 order/s: p95 10 dtk, 250 timeout), dihentikan otomatis |
| `20261203-235951_capacity_safe_tuned2` | 1.000 ms | Loncat-loncat: 50/s → 4,2 dtk; 250/s → 8 ms; 300/s → 479 ms; ≥350/s → 3–10 dtk. C **tidak ada** (anak tangga pertama gagal); analisis memberi peringatan "lolos setelah gagal" |
| `20261204-001712_spike_safe_before` | 0 | Pra-buka p95 cek kuota **10 ms**; buka p95 beli 2,3 dtk; 57,8% beli sukses; recovery **5 dtk** |
| `20261204-002750_spike_safe_tuned2` | 1.000 ms | Pra-buka p95 cek kuota **1,6 ms**; buka p95 beli 10 dtk, 3.609 timeout; 24,9% beli sukses; recovery 62 dtk |

Pola hasilnya acak dan tidak mengikuti variabel yang diubah. Pengukuran lingkungan **tanpa beban uji** (pgbench, 90 detik)
menunjukkan commit PostgreSQL turun dari 1.400–2.600/detik ke **200–440/detik selama ±25 detik**. Disk VM Docker macet
secara intermiten, dan pembelian (yang butuh commit) ikut macet, sementara cek kuota (baca saja) tetap cepat.

Yang **bisa** disimpulkan dari Run 8:
- Cache **konsisten** mempercepat cek kuota: p95 pra-buka **1,6–4,7 ms** dengan cache vs 10–1.083 ms tanpa cache (semua run spike).
- Dampak cache terhadap **kapasitas pembelian belum bisa disimpulkan**, karena tertutup oleh macetnya I/O lingkungan.
  Perlu diulang di lingkungan yang lebih tenang (container project lain dihentikan).

### Run 9 — Soak / endurance · `20261204-192931_soak_safe` (4 Desember 2026, malam, `-FreshDb`)

Beban konstan **60 menit**: 195 beli/detik + 780 cek kuota/detik = 975 request/detik (0,65 × ±1.500 request/detik kapasitas
dari Run 3). Direncanakan 3,51 juta request. Threshold SLO **FAIL** (k6 exit 99).

| Endpoint | Request terkirim | p50 | p95 | p99 | Error (timeout) | Sukses/detik | Tidak terlayani |
|---|---|---|---|---|---|---|---|
| cek kuota | 2.394.937 | 783 ms | 1.975 ms | 7.769 ms | 0,75% | 660 (dari 780) | 15,4% |
| beli | 675.680 | 922 ms | 4.789 ms | 10.000 ms | 2,59% | 183 (dari 195) | 6,2% |

Tren per blok 10 menit (dari `raw.csv.gz`, persentil dihitung per blok):

| Menit | p95 cek kuota | p95 beli | Timeout beli | CPU app (rata-rata) | RAM app |
|---|---|---|---|---|---|
| 0–10 | 9.991 ms | 10.000 ms | 13.485 | 81% | 135 MiB |
| 10–20 | 1.716 ms | 1.953 ms | 85 | 96% | 137 MiB |
| 20–30 | 1.565 ms | 1.669 ms | 0 | 98% | 133 MiB |
| 30–40 | 1.446 ms | 1.572 ms | 0 | 95% | 130 MiB |
| 40–50 | 1.653 ms | 1.743 ms | 0 | 97% | 138 MiB |
| 50–60 | 2.946 ms | 6.637 ms | 3.906 | 80% | 138 MiB |

**Ketahanan jangka panjang (tujuan soak) — tidak ada degradasi:**
- **Tidak ada memory leak:** RAM app bergerak di 128–147 MiB (batas 512 MiB) sepanjang 60 menit tanpa tren naik.
  RAM PostgreSQL 209–243 MiB (cache halaman terisi, lalu stabil).
- **Tidak ada latensi merayap:** p95 beli di menit 10–50 datar 1,57–1,95 detik, padahal tabel `orders` tumbuh menjadi
  675.680 baris (82 MB).
- **0 error 5xx, tidak ada crash.** 35.352 timeout seluruhnya terjadi di menit 0–11 dan 56–57. Menit 12–55
  (44 menit berturut-turut) tanpa satu pun timeout.
- **Data tetap konsisten:** 675.680 order = `sold` 675.680, 0 pembelian ganda.
- **Timeout ≠ gagal beli:** 17.476 pembelian yang timeout di sisi klien (>10 dtk) **tetap tercatat** di database
  (658.204 sukses + 17.476 timeout = 675.680 order). Pengguna melihat "gagal", padahal tiketnya sudah terbeli.

**Mengapa SLO gagal pada beban "hanya" 65% kapasitas — gangguan lingkungan, bukan RushTix:**
- Menit 10–55: CPU app **95–100%** untuk 975 request/detik, padahal di Run 3 (`215408`) anak tangga 1.000 request/detik
  hanya butuh CPU app **60–70%**. Biaya CPU per request ±1,4× lebih mahal dibanding Run 3, dan ±1,6× dibanding menit 58 soak.
- Selama soak, container cluster kind `task-tracker-control-plane` (project lain) memakai **45–65% CPU** (kemarin ±25–35%).
  Di menit 56 container itu melonjak ke 242%, lalu turun ke ±25%. Di menit 58 (container itu tenang, tanpa
  macet I/O), RushTix melayani beban yang **sama** dengan CPU app ±60% dan p95 beli **6 ms** (p50 2 ms), memenuhi SLO.
  Di menit 59 CPU app tetap rendah (±50%), tetapi p95 beli naik lagi ke 6,1 detik karena macet I/O.
- Menit 0–1, 5–7, 56–57, dan 59 menunjukkan pola **macet I/O** yang sama dengan Run 8: CPU app dan DB turun, sementara
  latensi naik (sampai batas timeout 10 detik).

Kesimpulan Run 9: **soak sah untuk pertanyaan ketahanan** (tidak ada memory leak, tidak ada degradasi seiring waktu,
data konsisten). Angka latensi absolutnya **tidak sah** sebagai ukuran performa RushTix, karena kapasitas efektif host
turun akibat container lain. Perlu diulang di lingkungan tenang untuk angka latensi.

## Validitas dan batasan

- **Definisi recovery time:** detik sejak lonjakan berakhir sampai latensi kembali normal, yaitu p95 jendela 10 detik
  ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik. Lebar jendela 10 detik tidak ikut dihitung.
- **Angka di atas kapasitas dibentuk oleh batas 2.000 VU.** k6 memakai maksimal 2.000 virtual user (±1.000 per scenario
  cek kuota dan beli; 50 untuk beli dini). Saat server melambat, semua VU sibuk menunggu, sehingga:
  - p95 di atas C (±1 detik di capacity, 2,3–5 detik saat spike) kira-kira = jumlah request yang sedang menunggu ÷ throughput server.
    Dengan lebih banyak VU, antrean (dan p95) akan lebih panjang.
  - "Tidak terlayani" = request yang tidak sempat dikirim karena VU habis (*dropped*) ditambah timeout. Angkanya bergantung pada
    pembagian VU per scenario. Artinya dibaca sebagai "pengguna yang tidak mendapat giliran", bukan "server menolak".
  - Di atas C, pembelian yang terkirim tetap diproses (tanpa 5xx). Sistem **melambat**, bukan gagal.

- CPU container k6 maksimal 298% dari batas 600% di semua run. Tidak ada run yang ditandai "k6 jenuh".
- Di host Docker yang sama berjalan container project lain (cluster kind `task-tracker-control-plane`, `studmate-postgres`)
  sepanjang pengujian. Pengukuran tanpa beban uji (pgbench) menunjukkan **disk VM Docker macet secara intermiten**
  (commit turun 5–10× selama ±25 detik). Ini batasan utama pengujian, dan karena inilah Run 8 tidak meyakinkan.
  Run 9 menambah bukti kedua: **CPU** juga direbut. Saat `task-tracker-control-plane` memakai 45–65% CPU, biaya CPU per
  request RushTix ±1,4–1,6× lebih mahal; saat container itu turun ke ±25%, beban yang sama kembali ringan.
- Run 2–7 dijalankan berurutan pada satu volume database. Latensi di fase normal semua run konsisten (p95 cek kuota 2,3–2,9 ms),
  tetapi variasi recovery time (5–150 dtk) dan perbedaan hasil pra-buka pagi vs malam kemungkinan ikut dipengaruhi gangguan I/O tersebut.
- **Rekomendasi pengulangan:** hentikan container project lain, jalankan setiap run dengan `-FreshDb`, dan ukur pgbench
  sebelum run untuk memastikan lingkungan tenang.
- Skala jauh di bawah Ticketmaster. Yang ditiru adalah **pola** dan **rasio permintaan terhadap kapasitas** (3–4× C).

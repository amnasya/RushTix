# Desain: RushTix — Performance Testing Penjualan Tiket Konser saat Lonjakan Trafik

Tanggal: 2026-12-03 · Status: DISETUJUI (2026-12-03)

## 1. Maksud dan alasan

Project mata kuliah SMQA yang akan dipresentasikan ke dosen. Diminta mengangkat **masalah nyata**:
situs penjualan tiket tumbang saat penjualan dibuka:

- **AS, Taylor Swift / Ticketmaster (Nov 2022):** 3,5 miliar request saat presale (4× rekor), termasuk bot; penjualan diperlambat/ditunda.
- **Inggris, Oasis (Agu 2024):** situs tiket terganggu saat penjualan dibuka; pengguna sulit akses dan terjebak antrean.
- **India, Coldplay / BookMyShow (Sep 2024):** sistem terganggu **beberapa menit sebelum** penjualan dibuka.

Kita membangun **RushTix**, web penjualan tiket konser fiktif, lalu mengujinya dengan **Grafana k6**
memakai pola trafik kasus-kasus tersebut. Project harus menjawab dengan angka:

1. Berapa request per detik yang bisa ditangani RushTix sebelum pembelian melambat atau gagal?
2. Bagaimana perilakunya saat lonjakan (termasuk lonjakan *sebelum* penjualan dibuka)?
3. Berapa lama sistem pulih setelah lonjakan berakhir?
4. Apakah kuota tetap benar di bawah konkurensi tinggi (tanpa overselling dan tanpa pembelian ganda)?

Cerita presentasi: **masalah nyata → ditiru → masalah ditemukan → diperbaiki → dibuktikan dengan angka.**

## 2. Tujuan, bukan tujuan, anti-tujuan

**Tujuan**
- Aplikasi RushTix (API + halaman web sederhana) yang bisa dijalankan dengan satu perintah (Docker Compose).
- Dua mode pembelian: `naive` (rentan race condition) dan `safe` (atomik), untuk perbandingan sebelum/sesudah.
- Tujuh skenario k6: smoke, load (baseline), capacity (breakpoint), stress, spike + recovery, quota,
  dan soak (opsional). Pemetaan ke jenis performance testing ada di §7.0.
- Dashboard Grafana untuk memantau langsung (sisi k6 dan sisi server) dan untuk demo.
- Hasil tiap run tersimpan sebagai data mentah + ringkasan angka, sebagai bukti di laporan.

**Bukan tujuan**
- Pembayaran sungguhan, login/keamanan sungguhan, email, kursi bernomor.
- Simulasi bot/serangan, deployment cloud, skala sebesar Ticketmaster.
- Frontend lengkap (SPA, admin panel). k6 menguji API, jadi UI tidak memengaruhi hasil.
- Laporan dan slide presentasi: dibuat terpisah setelah data uji ada.

**Anti-tujuan (gagal walau "jalan")**
- Angka yang dikarang atau hasil yang direkayasa. Contohnya `sleep()` buatan di kode untuk memaksa bug
  overselling muncul. Kalau mode `naive` ternyata tidak oversell, itu dilaporkan apa adanya.
- Respons "kuota habis" (409) atau "belum dibuka" (403) terhitung sebagai error server.
- Hasil yang tidak bisa diulang (tidak ada reset data, konfigurasi tidak tercatat).
- Menguji sistem milik pihak lain. Semua trafik hanya ke RushTix lokal.

## 3. Batasan lingkungan

- Laptop Windows 11, Intel Core 5 210H (8 core / 12 thread), RAM 16 GB. Docker Desktop, Node.js v26, Python 3.11 terpasang.
- k6 tidak terpasang dan dijalankan lewat image `grafana/k6`.
- Load generator berjalan di mesin yang sama dengan server. Untuk mengurangi saling rebut CPU, container
  `app` dan `db` diberi batas CPU (lihat §5). Ini dicatat sebagai batasan di laporan.

## 4. Pendekatan

| | Pendekatan | Trade-off |
|---|---|---|
| **A (dipilih)** | Web sederhana + API, dua mode pembelian (`naive` vs `safe`) | Bisa menunjukkan sebelum/sesudah dengan angka; effort fokus di testing; tampilan web sederhana |
| B | Web lengkap (React, login, admin) | Terlihat lebih "jadi", tapi kerjanya 2–3×, dan k6 hanya menguji API |
| C | API saja | Paling cepat, tapi user meminta "web" dan demo ke dosen jadi lemah |

Dipilih oleh user: **A**.

## 5. Arsitektur

```
             ┌──────────── docker compose ─────────────────────────────────┐
  Browser ──►│ app (Node.js + Express, port 3000)  ──► db (PostgreSQL 16)   │
  k6 ───────►│   /api/*  /metrics  / (halaman web)       ▲                  │
   │         │                                           │                  │
   │ remote  │ prometheus ◄── scrape: app /metrics, postgres-exporter       │
   └ write ─►│     ▲                                                        │
             │ grafana (port 3001, dashboard ter-provision)                 │
             └─────────────────────────────────────────────────────────────┘
```

| Service | Image / basis | Batas sumber daya (keputusan saya) |
|---|---|---|
| `app` | Node.js LTS + Express, `pg` (node-postgres), `prom-client` | 1 CPU, 512 MB |
| `db` | `postgres:16` | 2 CPU, 1 GB |
| `postgres-exporter` | `prometheuscommunity/postgres-exporter` | n/a |
| `prometheus` | `prom/prometheus`, dengan `--web.enable-remote-write-receiver` | n/a |
| `grafana` | `grafana/grafana`, datasource + dashboard di-provision dari file | n/a |
| `k6` | `grafana/k6`, profil compose terpisah (`--profile test`), dijalankan per tes | n/a |

Alasan Prometheus (bukan InfluxDB): satu sumber data untuk metrik k6 (lewat output `experimental-prometheus-rw`)
dan metrik server. Grafana bisa menampilkan p95 klien berdampingan dengan kondisi pool DB.

Aplikasi berjalan sebagai **satu proses Node** (tanpa cluster). Ini karakteristik yang disengaja dan kemungkinan
besar menjadi salah satu bottleneck; dicatat di laporan.

## 6. Aplikasi RushTix

### 6.1 Data

- `concerts` (id, name, venue, starts_at, `sale_opens_at`)
- `ticket_categories` (id, concert_id, name, price, `quota`, `sold`)
- `users` (id, name, `email` UNIQUE). Di-seed N pengguna: `user00001@rushtix.test`, dst.
- `orders` (id, user_id, concert_id, category_id, created_at)
  - mode `safe`: ada constraint `UNIQUE (concert_id, user_id)`
  - mode `naive`: constraint itu **tidak ada** (bagian dari "versi sebelum diperbaiki")

Konser dan artis fiktif (mis. "Aurora Night Live"); tidak memakai nama artis nyata di aplikasi.

### 6.2 Endpoint

| Method | Path | Fungsi | Respons |
|---|---|---|---|
| GET | `/` | Halaman web: info konser, sisa kuota per kategori (auto-refresh), hitung mundur ke `sale_opens_at`, form beli (email + kategori) | HTML |
| GET | `/api/concerts/:id` | **Cek kuota**: konser + kategori + sisa kursi | 200 |
| POST | `/api/orders` | **Beli tiket** `{ email, categoryId }` | 201 berhasil · 409 `SOLD_OUT` · 409 `ALREADY_PURCHASED` · 403 `SALE_NOT_OPEN` · 404 `NOT_FOUND` · 5xx error |
| GET | `/api/health` | Cek hidup + koneksi DB | 200 / 503 |
| GET | `/metrics` | Metrik Prometheus | text |
| POST | `/api/admin/reset` | Reset data uji (lihat 6.4). Hanya aktif bila `ADMIN_ENABLED=true` | 200 |

Setiap respons non-2xx dari API berisi JSON `{ "code": "...", "message": "..." }` agar k6 bisa mengklasifikasi.

### 6.3 Logika pembelian

Urutan umum: cari user dari email → cek `sale_opens_at` (403 bila belum) → proses sesuai mode.

**Mode `naive`** (pola check-then-act yang umum ditulis pemula, tanpa delay buatan):
1. `SELECT quota, sold` → bila `sold >= quota` balas 409 `SOLD_OUT`
2. `SELECT` order milik user untuk konser ini → bila ada balas 409 `ALREADY_PURCHASED`
3. `INSERT` order
4. `UPDATE ticket_categories SET sold = <nilai sold yang dibaca di langkah 1> + 1` (read-modify-write)

Tanpa transaksi pembungkus. Yang diharapkan di bawah konkurensi: order > kuota, order ganda, dan
`sold` tidak cocok dengan jumlah order (lost update).

**Mode `safe`** (satu transaksi):
1. `INSERT` order. Bila melanggar unique constraint (kode 23505), rollback dan balas 409 `ALREADY_PURCHASED`.
2. `UPDATE ticket_categories SET sold = sold + 1 WHERE id = $1 AND sold < quota RETURNING id`.
   Bila 0 baris, rollback dan balas 409 `SOLD_OUT`.
3. `COMMIT`, balas 201.

### 6.4 Konfigurasi dan reset

Variabel lingkungan `app`:

| Variabel | Default | Fungsi |
|---|---|---|
| `PURCHASE_MODE` | `safe` | `naive` / `safe` |
| `DB_POOL_SIZE` | `10` | ukuran pool koneksi (tombol tuning) |
| `AVAILABILITY_CACHE_MS` | `0` | cache hasil cek kuota di memori; 0 = mati (tombol tuning) |
| `ADMIN_ENABLED` | `true` | mengaktifkan endpoint reset |

`POST /api/admin/reset` dengan body `{ categories, quotaPerCategory, users, saleOpensInSeconds }`
(`categories` 1–3: Festival, CAT 1, VIP; uji kuota memakai 1):
menghapus dan menyusun ulang schema sesuai `PURCHASE_MODE` yang sedang aktif, seed konser + kategori +
N user, dan set `sale_opens_at = now() + saleOpensInSeconds`. Dipanggil oleh `setup()` di setiap script k6,
sehingga setiap run mulai dari kondisi yang sama.

Ganti mode = ubah `PURCHASE_MODE` lalu restart `app`, dibungkus satu perintah di script runner (§8).

### 6.5 Metrik server (`/metrics`)

Bawaan `prom-client` (CPU proses, memori, event loop lag) ditambah:
- histogram durasi HTTP per route + status
- gauge pool DB: `total`, `idle`, **`waiting`** (bukti antrean koneksi)
- counter hasil order per `code`

Ditambah `postgres-exporter`: koneksi aktif, lock, transaksi per detik.

## 7. Pengujian k6

### 7.0 Cakupan jenis performance testing

| Jenis | Dicakup oleh | Status |
|---|---|---|
| Smoke test | `smoke.js` | wajib |
| Load test (beban normal / average-load) | `load.js` (sekaligus menjadi **baseline**) | wajib |
| Breakpoint / capacity test | `capacity.js` | wajib |
| Stress test | `stress.js` | wajib |
| Spike test | `spike.js` | wajib (skenario inti kasus konser) |
| Recovery test | fase pemulihan di `spike.js` dan `stress.js` | wajib |
| Concurrency / data-integrity test | `quota.js` (naive vs safe) | wajib |
| Soak / endurance test | `soak.js` | **opsional** (butuh ±1 jam) |
| Scalability test | run 8 (§9): ulangi capacity + spike setelah tuning (pool, cache, dan/atau batas CPU) | wajib bila waktu cukup |
| Volume test | tidak diuji khusus. Database tetap berisi ±300.000 user selama tes, jadi query berjalan di atas data yang tidak kecil | di luar cakupan |

Beda **capacity** vs **stress** vs **spike**:
- **Capacity** naik bertahap untuk *menemukan* batas.
- **Stress** sengaja *ditahan di atas* batas itu beberapa menit untuk melihat cara sistem gagal
  (lambat? error? crash/restart?) dan apakah pulih.
- **Spike** naik *mendadak* (detik, bukan menit), meniru momen penjualan dibuka.

### 7.1 Aturan umum (semua script)
- **Open model** (`constant-arrival-rate` / `ramping-arrival-rate`) untuk semua tes beban.
- `http.setResponseCallback(http.expectedStatuses(200, 201, 403, 409))`, sehingga `http_req_failed` hanya
  berisi error sesungguhnya (5xx, timeout, koneksi gagal).
- Tag `endpoint: availability | order` di tiap request.
- Metrik custom: `orders_success`, `orders_sold_out`, `orders_duplicate`, `orders_not_open`,
  `server_errors` (5xx), `timeouts` (status 0 / timeout).
- Timeout request: 10 detik.
- **1 iterasi = 1 request** (GET cek kuota *atau* POST beli), supaya laju iterasi = RPS.
- **Jumlah VU** tidak ditentukan langsung pada tes arrival-rate. Ukuran awalnya memakai Little's Law:
  `VU ≈ laju (req/s) × waktu respons (s)`. `preAllocatedVUs` = laju puncak × waktu respons baseline × 2;
  `maxVUs` = batas aman laptop (awal **2.000**). Bila `dropped_iterations` > 0, laju yang diminta tidak
  tercapai, dan ini dilaporkan sebagai tanda server tidak mampu mengikuti (atau VU kurang, dibedakan lewat
  CPU container k6).
- **SLO / thresholds (keputusan saya, bisa diubah):**
  - p95 `availability` < 500 ms
  - p95 `order` < 1000 ms
  - (5xx + timeout) < 1%
- Semua angka laju (RPS) dan durasi dibaca dari variabel lingkungan dengan default. Default awal
  disesuaikan setelah smoke + load, karena kapasitas sebenarnya belum diketahui.

### 7.2 Skenario

| Script | Tujuan | Pola | Kuota |
|---|---|---|---|
| `smoke.js` | Script dan sistem jalan | 1 VU, beberapa iterasi tiap endpoint | besar |
| `load.js` | Load test beban normal + angka **baseline** | laju konstan rendah (hari biasa), cek kuota + beli, ±5 menit (1 menit pertama = warm-up, dibuang dari analisis) | besar |
| `capacity.js` | Breakpoint: RPS maksimum | `ramping-arrival-rate` naik bertahap dengan **plateau per level** (mis. tiap level 1 menit), berhenti otomatis bila error > 10% | sangat besar (agar pembelian selalu diproses penuh) |
| `stress.js` | Perilaku di atas batas + pemulihan | naik bertahap ke ±150% kapasitas hasil `capacity.js`, **tahan 5 menit**, turun ke beban normal dan pantau 5 menit | sangat besar |
| `spike.js` | Pola konser + pemulihan | lihat 7.3 | sangat besar |
| `quota.js` | Integritas kuota | 100 kursi, 500 user unik menyerbu tepat saat buka; 50 di antaranya mencoba 2× (uji pembelian ganda) | 100 |
| `quota.js` varian besar (opsional) | Integritas kuota pada skala lebih besar | 1.000 kursi, 10.000 user unik, ditembakkan dengan `constant-arrival-rate` selama beberapa detik (bukan 10.000 VU sekaligus) | 1.000 |
| `soak.js` (opsional) | Degradasi jangka panjang (memory leak, pool bocor, p95 merayap naik) | laju konstan ±60–70% kapasitas selama ±60 menit | sangat besar |

Laju `stress.js` dan `soak.js` diturunkan dari hasil `capacity.js`, sehingga keduanya dijalankan setelahnya.

**Keunikan pembeli (penting):** pada capacity dan spike, setiap pembelian memakai user **berbeda**
(dipilih dari indeks iterasi global, mis. `exec.scenario.iterationInTest`). Kalau user dipakai ulang, server
hanya membalas 409 `ALREADY_PURCHASED` yang murah dan RPS terlihat tinggi palsu. Jadi `reset` harus
men-seed user sebanyak (laju puncak × durasi) + cadangan, misalnya 300.000 user via `generate_series`.

**Uji kuota** memakai **satu kategori** berisi 100 kursi. Ada 550 VU dengan satu iterasi masing-masing
(500 user unik + 50 percobaan kedua). Semua VU menunggu hingga `sale_opens_at` (dikirim dari `setup()`),
lalu menembak bersamaan.

### 7.3 Pola `spike.js`

| Fase | Cek kuota (GET) | Beli (POST) | Meniru |
|---|---|---|---|
| 1. Normal | rendah | 0 (belum buka) | hari biasa |
| 2. Pra-buka | naik tajam | sedikit (orang menekan beli terlalu dini, dapat 403) | BookMyShow / Coldplay |
| 3. Buka | tetap tinggi | **lonjakan tajam** | Ticketmaster / Oasis |
| 4. Pemulihan | kembali rendah | kembali rendah | diukur: kapan normal lagi |

Fase 4 berlangsung minimal 5 menit agar pemulihan sempat terlihat.

**Kekuatan beban relatif terhadap kapasitas (C dari `capacity.js`):** skala absolut kasus nyata (Ticketmaster:
3,5 miliar request, 4× rekor sebelumnya) tidak bisa ditiru di laptop. Yang ditiru adalah **rasio permintaan
terhadap kapasitas**: di semua kasus, permintaan jauh melampaui kemampuan sistem. Karena itu laju spike
ditentukan sebagai kelipatan C, bukan angka tetap:
- **C** = laju beli (order/s) tertinggi yang masih memenuhi SLO di `capacity.js`, di mana cek kuota berjalan
  4× laju beli. Jadi total request pada titik kapasitas = **5 × C** req/s.
- fase 2 (pra-buka): cek kuota ≈ **5 × C** req/s (cek kuota saja sudah setara total kapasitas penuh)
- fase 3 (buka): beli **3× C** (default), ditambah varian **4× C** yang meniru "4× rekor" Ticketmaster
- laporan memisahkan **beban yang ditawarkan** (offered) dan **beban yang terlayani** (served).
  `dropped_iterations` + timeout dilaporkan sebagai "permintaan yang tidak terlayani", yang setara dengan fans
  yang gagal masuk.

Batas CPU container `app` (1 CPU) memastikan RushTix mencapai batasnya **sebelum** laptop kehabisan
tenaga untuk menghasilkan beban. Kalau CPU container k6 mendekati 100%, hasil run itu ditandai tidak valid.

### 7.4 Uji kuota dan verifikasi PostgreSQL
Dijalankan **dua kali**: mode `naive` dan mode `safe`. Setelah tiap run, `scripts/verify-quota.sql` dijalankan
langsung di container DB:
- jumlah order per kategori (harus ≤ kuota)
- user dengan order > 1 untuk konser yang sama (harus 0)
- `sold` vs jumlah order (harus sama)

Hasil yang diharapkan di mode `safe`: 100 berhasil, sisanya 409, 0 error server, 0 duplikat.

### 7.5 Definisi recovery time
Waktu dari akhir fase lonjakan (fase 3 `spike.js`, atau akhir fase tahan `stress.js`) sampai
**p95 jendela 10 detik ≤ maks(1,2 × p95 baseline (`load.js`), p95 baseline + 50 ms)** dan **error < 1%**, bertahan
**30 detik berturut-turut**. Nilai yang dilaporkan adalah awal jendela sehat pertama (lebar jendela 10 detik tidak ikut dihitung). Dihitung oleh `scripts/analyze.js` dari data mentah k6.

## 8. Menjalankan dan menyimpan hasil

- `scripts/run-test.ps1 -Test <smoke|load|capacity|stress|spike|quota|soak> -Mode <naive|safe> [-Label <teks>]`:
  set mode, restart app bila perlu, jalankan k6 di container, simpan hasil.
- Setiap run disimpan di `results/<tanggal-jam>_<test>_<mode>_<label>/`:
  - `raw.csv.gz` (output CSV k6, dikompresi; bisa ratusan MB sehingga disimpan lokal dan **tidak di-commit**),
    `summary.json` + `meta.json` (via `handleSummary`)
  - `docker-stats.jsonl` (sampel CPU/RAM tiap container selama run, untuk mendeteksi k6 yang jenuh)
  - `config.json` (mode, pool size, cache, laju, versi commit)
  - `verify.txt` (khusus quota)
  - `analysis.md` (keluaran `analyze.js`: tabel per level/fase, p95, error rate, order sukses/detik, recovery time)
- Dashboard Grafana "RushTix Load Test" berisi: RPS per endpoint, p95 per endpoint, sebaran status/kode,
  order sukses/detik, CPU dan event loop lag app, pool `waiting`, koneksi dan lock PostgreSQL.

## 9. Rencana eksperimen (untuk bahan presentasi)

| # | Run | Jenis | Mode | Konfigurasi | Pertanyaan yang dijawab |
|---|---|---|---|---|---|
| 1 | smoke | smoke | safe | default | sistem siap? |
| 2 | load | load + baseline | safe | default | angka normal |
| 3 | capacity | breakpoint | safe | default | RPS maksimum (Q1) |
| 4 | stress | stress + recovery | safe | default | cara gagal di atas batas, dan apakah pulih (Q2, Q3) |
| 5 | spike | spike + recovery | safe | default | perilaku lonjakan pola konser + recovery (Q2, Q3) |
| 6 | quota | concurrency | naive | default | apakah bug overselling/ganda muncul? (Q4, "sebelum") |
| 7 | quota | concurrency | safe | default | kuota benar? (Q4, "sesudah") |
| 8 | capacity + spike | scalability | safe | **tuning** sesuai bottleneck temuan run 3–5 (mis. pool, cache, CPU) | perbaikan kapasitas sebelum/sesudah |
| 9 | soak (opsional) | soak | safe | default | ada degradasi jangka panjang? |

Run 3, 5, dan 7 diulang **3×** dan yang dilaporkan median-nya. Tuning di run 8 tidak ditentukan sekarang:
diputuskan dari bottleneck yang benar-benar teramati.

## 10. Struktur folder

```
app/            Dockerfile, package.json, src/, public/index.html, db/schema-*.sql, test/
tests/k6/       lib/ (konfigurasi, metrik, helper), smoke.js, load.js, capacity.js, stress.js, spike.js, quota.js, soak.js
scripts/        run-test.ps1, verify-quota.sql, analyze.js
monitoring/     prometheus.yml, grafana/provisioning/, grafana/dashboards/rushtix.json
results/        hasil tiap run (ikut disimpan sebagai bukti)
docs/           desain, catatan
docker-compose.yml, README.md (cara menjalankan dari nol)
```

## 11. Pengujian aplikasi itu sendiri
- Test integrasi (Node test runner, terhadap PostgreSQL di Docker) untuk logika pembelian:
  - mode `safe`: N request paralel ke kuota kecil menghasilkan order tepat = kuota, tanpa duplikat
  - kode respons 403 / 404 / 409 sesuai kondisi
- Mode `naive` tidak diberi test "harus oversell" (sifatnya tidak deterministik); perilakunya dibuktikan lewat `quota.js`.

## 12. Version control
Folder project belum berupa repo git. Langkah pertama implementasi adalah `git init`, agar setiap run bisa
mencatat versi kode (`config.json`) dan perubahan sebelum/sesudah tuning bisa ditelusuri.

## 13. Diserahkan ke builder
- Angka default laju/durasi tiap skenario (disesuaikan setelah smoke + load).
- Detail layout halaman web (cukup satu halaman yang rapi dan jelas).
- Detail panel dashboard Grafana selama mencakup daftar di §8.
- Pemilihan versi persis image dan paket.

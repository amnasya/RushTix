# RushTix — Performance Testing Penjualan Tiket Konser

Project SMQA: meniru masalah nyata **situs tiket konser yang tumbang saat penjualan dibuka**
(Taylor Swift/Ticketmaster 2022, Oasis 2024, Coldplay/BookMyShow 2024) pada web tiket buatan sendiri,
**RushTix**, lalu mengujinya dengan **Grafana k6**.

- Desain lengkap: [docs/superpowers/specs/2026-12-03-rushtix-design.md](docs/superpowers/specs/2026-12-03-rushtix-design.md)
- Hasil eksperimen: [docs/hasil-eksperimen.md](docs/hasil-eksperimen.md)
- Catatan perbaikan bug: [CHANGELOG_FIXES.md](CHANGELOG_FIXES.md)

## Isi project

| Bagian | Lokasi | Keterangan |
|---|---|---|
| Aplikasi RushTix | `app/` | Node.js + Express + PostgreSQL. Halaman web + API cek kuota dan beli tiket |
| Dua mode pembelian | `app/src/purchase.js` | `naive` (versi "sebelum diperbaiki", rentan race condition) dan `safe` (transaksi atomik) |
| Skenario k6 | `tests/k6/` | smoke, load, capacity, stress, spike, quota, soak |
| Runner | `scripts/run-test.ps1` | Satu perintah: siapkan stack → jalankan k6 → simpan hasil → verifikasi → analisis |
| Analisis | `scripts/analyze.js` | Tabel p95/RPS/error per endpoint, per fase, per anak tangga, kapasitas C, recovery time |
| Monitoring | `monitoring/` | Prometheus + Grafana (dashboard "RushTix Load Test" otomatis terpasang) |
| Hasil | `results/<run>/` | Satu folder per run (lihat "Isi folder hasil") |

## Prasyarat

- Docker Desktop (menyala)
- Node.js 20+ (untuk test dan analisis)
- Windows PowerShell

> **Catatan port:** database RushTix memakai port host **5433**, karena 5432 sudah dipakai PostgreSQL lokal Windows.

## Menjalankan dari nol

```powershell
docker compose up -d --build
```

| Alamat | Isi |
|---|---|
| http://localhost:3000 | Web RushTix (hitung mundur, sisa kursi, form beli) |
| http://localhost:3001/d/rushtix | Dashboard Grafana "RushTix Load Test" (tanpa login) |
| http://localhost:9090 | Prometheus |

Akun uji web: `user00001@rushtix.test` s.d. `user01000@rushtix.test`.
Buka ulang hitung mundur: `curl.exe -X POST localhost:3000/api/admin/reset -H "Content-Type: application/json" -d "{\"saleOpensInSeconds\":30}"`.

## Test otomatis

```powershell
cd app; npm install; npm test; cd ..            # test aplikasi (butuh container db menyala)
node --test "tests/k6/test/*.test.js" "scripts/test/*.test.js"   # test helper k6 + analisis
```

> Test aplikasi me-reset database yang sama dengan yang dipakai container. Jangan jalankan saat eksperimen berlangsung.

## Menjalankan pengujian performa

Dari PowerShell di folder project:

```powershell
Set-ExecutionPolicy -Scope Process Bypass        # sekali per jendela PowerShell
.\scripts\run-test.ps1 -Test smoke
```

Parameter runner: `-Test <smoke|load|capacity|stress|spike|quota|soak>`, `-Mode <safe|naive>` (default safe),
`-Label <teks>`, `-PoolSize <n>` (default 10), `-CacheMs <n>` (default 0), `-K6Env @{KUNCI=nilai}`,
`-Baseline <folder hasil load>` (dibutuhkan stress/spike untuk recovery time),
`-FreshDb` (buat ulang volume database sebelum run agar kondisi awal setiap run sama; **disarankan untuk semua run**).

> **Lingkungan harus tenang.** Hentikan container project lain di Docker Desktop selama pengujian. Disk VM Docker yang
> dipakai bersama terbukti bisa macet sesaat dan mengacaukan hasil (lihat `CHANGELOG_FIXES.md` Fix #3).

### Urutan eksperimen (spec §9)

| # | Jenis | Perintah |
|---|---|---|
| 1 | Smoke | `.\scripts\run-test.ps1 -Test smoke` |
| 2 | Load + baseline | `.\scripts\run-test.ps1 -Test load` → catat foldernya sebagai `$B` |
| 3 | Capacity (breakpoint) | `.\scripts\run-test.ps1 -Test capacity` (3×) → ambil **C** dari baris "C =" |
| 4 | Stress + recovery | `.\scripts\run-test.ps1 -Test stress -K6Env @{C=<C>} -Baseline $B` |
| 5 | Spike pola konser + recovery | `.\scripts\run-test.ps1 -Test spike -K6Env @{C=<C>} -Baseline $B` (3×), varian `@{C=<C>; PEAK_MULT=4} -Label x4` |
| 6 | Quota "sebelum" | `.\scripts\run-test.ps1 -Test quota -Mode naive` (3×) |
| 7 | Quota "sesudah" | `.\scripts\run-test.ps1 -Test quota -Mode safe` (3×), varian `-K6Env @{VARIANT='large'}` |
| 8 | Scalability (tuning) | ulangi capacity/spike dengan `-PoolSize` atau `-CacheMs` sesuai bottleneck, `-Label tuned` |
| 9 | Soak (opsional, ±1 jam) | `.\scripts\run-test.ps1 -Test soak -K6Env @{C=<C>}` |

Contoh: `$B = 'results\20261203-220000_load_safe'`.

### Isi folder hasil (`results/<tanggal-jam>_<tes>_<mode>[_label]/`)

| File | Isi |
|---|---|
| `analysis.md` / `analysis.json` | Ringkasan angka: tabel per endpoint, per fase/anak tangga, C, recovery time, offered vs served |
| `summary.json` | Ringkasan bawaan k6 (termasuk status threshold) |
| `meta.json` | Parameter skenario dan batas waktu tiap fase |
| `config.json` | Mode, pool, cache, env k6, exit code k6, commit git |
| `docker-stats.jsonl` | CPU/RAM tiap container setiap 5 detik (untuk cek k6 jenuh) |
| `k6.log` | Output k6 |
| `verify.txt` | Khusus quota: hasil `scripts/verify-quota.sql` (PASS/FAIL) |
| `raw.csv.gz` | Data mentah k6 per request (besar, tidak di-commit) |

## Definisi penting

- **SLO**: p95 cek kuota < 500 ms, p95 beli < 1000 ms, error (5xx + timeout) < 1%.
  403 (belum dibuka) dan 409 (kuota habis / sudah membeli) **bukan error**.
- **C**: laju beli (order/detik) tertinggi yang masih memenuhi SLO di uji capacity, dengan cek kuota berjalan 4× laju beli.
- **Recovery time**: detik dari akhir lonjakan sampai latensi kembali normal: p95 (jendela 10 detik) ≤ maks(1,2 × baseline,
  baseline + 50 ms) dan error < 1%, bertahan 30 detik berturut-turut. Lebar jendela 10 detik tidak ikut dihitung.
- **C** dipilih dari anak tangga terakhir yang lolos **sebelum kegagalan pertama** (dropped juga harus ≤ 1%).

## Batasan pengujian

- Pembeli disimulasikan oleh k6. Server, database, dan semua angka hasil **nyata (diukur)**.
- Skala jauh lebih kecil dari Ticketmaster (3,5 miliar request). Yang ditiru adalah **pola** lonjakan dan
  **rasio permintaan terhadap kapasitas** (spike 3–4× C).
- k6 dan server berjalan di laptop yang sama. Aplikasi dibatasi 1 CPU agar RushTix mencapai batasnya lebih dulu,
  dan run dengan k6 jenuh ditandai **tidak valid** di `analysis.md`.
- Bot dan serangan tidak disimulasikan. Tidak ada pembayaran atau login sungguhan.

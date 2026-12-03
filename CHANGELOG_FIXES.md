# CHANGELOG_FIXES — RushTix

Catatan perbaikan bug (terbaru → terlama). Cari dulu di sini sebelum memperbaiki bug baru:
`grep -n -i "<gejala|komponen>" CHANGELOG_FIXES.md`

### Fix #4 — Temuan review akhir: C bisa salah pilih, recovery kelebihan 10 detik, cache tanpa single-flight

| | |
|---|---|
| Tanggal | 2026-12-04 |
| File | `scripts/lib/analysis.js` (`capacityFromStairs`, `recoveryTimeSec`), `scripts/analyze.js`, `app/src/availability.js` |
| Masalah | (a) `capacityFromStairs` memilih anak tangga lolos **tertinggi** walaupun ada yang gagal sebelumnya dan mengabaikan *dropped*. Run `235951_capacity_safe_tuned2` (50/s gagal 4,2 dtk, 250/300 lolos) tertulis "C = 300". (b) Recovery = akhir jendela sehat pertama, sehingga lebar jendela 10 dtk ikut terhitung (test rencana: latensi normal di detik 60, tertulis 30 bukan 20). (c) Cache cek kuota: 20 request serentak saat cache kosong memicu **40 query** (20× muat). Muat yang dimulai sebelum reset menyimpan data lama setelah `clear()`. |
| Akar | (a) Pemilihan maksimum tanpa urutan. (b) Konvensi jendela trailing `[t−10, t)` tanpa koreksi. (c) Cache menyimpan nilai, bukan promise, dan `cache.set` setelah `await` tanpa memeriksa apakah sudah di-`clear()`. |
| Fix | (a) C = anak tangga terakhir sebelum kegagalan pertama; gagal juga bila dropped > 1% request yang direncanakan; laporan memberi peringatan bila ada yang lolos setelah gagal. (b) Recovery = `max(0, awalStreak − 10 − akhirLonjakan)`. (c) Cache menyimpan promise (single-flight), entri gagal dihapus, dan hasil muat lama tidak disimpan bila entrinya sudah di-`clear()`. |
| Verifikasi | Test baru/diubah RED → GREEN: `capacityFromStairs: anak tangga yang lolos SETELAH…`, `…dropped > 1%…`, `recovery: pulih 20 dtk…` (30→20), `recovery: error…` (60→50), `recovery: semua endpoint…` (60→50), `cache single-flight…` (40 query → 2), `cache: hasil muat … sebelum clear()…` (100 → 95). Suite app 40/40, test murni 21/21. Analisis ulang semua run: C pagi tetap 250/300/300; `tuned2` jadi "tidak ada" + peringatan; recovery turun 10 dtk (stress 28→18, spike 19/79/160→9/69/150, 4× C 95→85). |
| Pelajaran | Metrik turunan yang dijadikan jawaban penelitian (C, recovery) harus diuji dengan pola data "tidak ideal" (gagal lalu lolos), bukan hanya kurva monoton. |
| Log Keyword | `capacityFromStairs`, `passedAfterFailure`, `recoveryTimeSec`, `windowSec`, `single-flight`, `availability cache` |
| Deploy | Lokal. Hasil analisis semua run sudah diperbarui. Fix cache baru berpengaruh pada run berikutnya (Run 8 ulang). |

### Fix #3 — Hasil "sesudah tuning" tidak sah: volume PostgreSQL yang sudah lambat membuat commit tertahan, bukan efek cache

| | |
|---|---|
| Tanggal | 2026-12-03 |
| File | `scripts/run-test.ps1` (switch baru `-FreshDb`), metodologi eksperimen |
| Masalah | Run 8 pertama (`-CacheMs 1000`) tampak katastrofik: capacity tuned p95 beli ±10 detik bahkan di 50 order/s (C tidak terdefinisi), spike tuned 3.164 timeout. Sebelumnya (tanpa cache) 50 order/s hanya 4,5 ms. |
| Akar | Bukan cache. Uji A/B/A pada beban sama (50 beli + 200 cek/s, 60 dtk): cache=1000 → p95 10 dtk / 25% error; cache=0 → 123 ms; cache=1000 lagi → 115 ms / 0 error. Setelah **volume database RushTix dibuat ulang**, cache=0 → **11,1 ms**. Setelah ±35 run berat (±11 GB tulisan, puluhan drop/seed ratusan ribu user), volume PostgreSQL masuk kondisi commit lambat: koneksi menunggu `Lock: transactionid` di belakang commit yang menunggu `WALWrite`/`WALSync`, dan reset tertahan >15 dtk di `DataFileImmediateSync`. CPU aplikasi hanya 0,2–0,7 core. Di host yang sama juga berjalan cluster kind `task-tracker-control-plane` dan `studmate-postgres` (project lain) sebagai sumber noise I/O. |
| Fix | Runner punya `-FreshDb` (hapus hanya volume `rushtix_db-data` sebelum run, dicatat di `config.json`). Perbandingan sebelum/sesudah diulang berpasangan, keduanya dengan `-FreshDb`. Run 8 pertama ditandai **TIDAK SAH**. |
| Verifikasi | Cache sebagai penyebab: **terbantah** (A/B/A, folder `*_diagcache`, `*_diagnocache`, `*_diagcache2`). **Koreksi diagnosis:** volume baru saja **tidak cukup**. Run 8 ulang dengan `-FreshDb`: capacity tanpa cache (`20261203-235902_capacity_safe_before`) tetap macet di anak tangga pertama (p95 10 dtk pada 50 order/s), dan capacity dengan cache loncat-loncat (8 ms ↔ 10 dtk). pgbench saat RushTix **tidak diuji**: 1.400–2.600 commit/dtk turun ke **200–440 commit/dtk selama ±25 dtk** (stddev latensi sampai 45 ms). Akar sebenarnya: **I/O disk VM Docker yang macet secara intermiten**, dengan dugaan kuat dari cluster kind `task-tracker-control-plane` di host yang sama (belum terbukti). Status: **PENDING**, menunggu keputusan pemilik project untuk menghentikan container lain lalu mengulang run yang sensitif latensi. |
| Pelajaran | Pada perbandingan sebelum/sesudah, kondisi awal lingkungan harus sama. Satu run yang hasilnya ekstrem harus diulang dengan satu variabel berubah sebelum disimpulkan. Ukur juga kesehatan lingkungan **tanpa beban uji** (pgbench idle); diagnosis pertama ("volume lambat") ternyata hanya kebetulan waktu. |
| Log Keyword | `FreshDb`, `cache`, `tuning`, `WALSync`, `transactionid`, `run 8`, `tidak sah` |
| Deploy | Lokal (runner). |

### Fix #2 — Penjualan dibuka lebih awal dari rencana: `sale_opens_at` dihitung dari awal transaksi reset

| | |
|---|---|
| Tanggal | 2026-12-03 |
| File | `app/src/schema.js` (`resetDatabase`) |
| Masalah | Reset dengan seed besar membuat penjualan dibuka lebih cepat dari `saleOpensInSeconds`. Repro: `users: 400000, saleOpensInSeconds: 5` → penjualan dibuka **2,19 detik** setelah reset selesai, bukan ±5 detik. Pada `spike.js` (seed ±300 ribu user) fase "beli dini" bisa ikut sukses dan lonjakan pembelian bergeser. |
| Akar | `now()` di PostgreSQL = waktu **awal transaksi**. Seed ratusan ribu user butuh ±3 detik di dalam transaksi yang sama, sehingga jam buka yang dihitung di awal sudah "terpakai" saat transaksi selesai. |
| Fix | Jam buka di-set di akhir transaksi: `UPDATE concerts SET sale_opens_at = clock_timestamp() + make_interval(secs => $2)`. |
| Verifikasi | Test `sale_opens_at dihitung setelah seed selesai (seed besar tidak memajukan jam buka)` RED (2,19 dtk) → GREEN (> 4,5 dtk). Suite app 37/37. Spike dry run: 190 respons 403 di fase pra-buka, 0 pembelian sukses sebelum detik buka. |
| Pelajaran | Untuk timestamp yang harus "sekarang yang sebenarnya" di dalam transaksi panjang, pakai `clock_timestamp()`, bukan `now()`. |
| Log Keyword | `sale_opens_at`, `SALE_NOT_OPEN`, `reset`, `clock_timestamp`, `beli_dini` |
| Deploy | Lokal (Docker Compose). Runner sekarang `docker compose up -d --build` sehingga container selalu memakai kode terbaru. |

### Fix #1 — Recovery time "tidak pulih" palsu: batas relatif 1,2× terlalu sensitif untuk baseline beberapa ms

| | |
|---|---|
| Tanggal | 2026-12-03 |
| File | `scripts/lib/analysis.js` (`recoveryTimeSec`), spec §7.5 |
| Masalah | Stress dry run (C=20, sistem tidak pernah kewalahan) dilaporkan **"tidak pulih"**. Baseline p95 beli 11,9 ms → batas 1,2× = 14,3 ms. Satu jendela 10 detik berisi p95 15,7 ms (selisih 4 ms) memutus hitungan 30 detik sehat. |
| Akar | Definisi pulih hanya relatif (`p95 ≤ 1,2 × baseline`). Pada baseline yang sangat kecil, noise beberapa milidetik melewati batas, sehingga sistem sehat tidak pernah memenuhi "30 detik berturut-turut". |
| Fix | Batas pulih = `max(1,2 × baseline, baseline + 50 ms)` (parameter `minToleranceMs = 50`). Spec §7.5 dan teks laporan diperbarui. |
| Verifikasi | Test `recovery: noise beberapa ms di atas 1,2× baseline kecil…` RED → GREEN; test `degradasi nyata … tetap terdeteksi` (p95 70 ms vs baseline 12 ms → null) PASS. Suite analisis 13/13. Analisis ulang stress dry run: "tidak pulih" → **0 detik**. |
| Pelajaran | Ambang relatif terhadap angka yang sangat kecil butuh toleransi absolut minimum; jika tidak, noise terbaca sebagai degradasi. |
| Log Keyword | `recovery`, `tidak pulih`, `baseline`, `minToleranceMs`, `analyze.js` |
| Deploy | Lokal (skrip analisis). |

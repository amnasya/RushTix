# CHANGELOG_FIXES — RushTix

Catatan perbaikan bug (terbaru → terlama). Cari dulu di sini sebelum memperbaiki bug baru:
`grep -n -i "<gejala|komponen>" CHANGELOG_FIXES.md`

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

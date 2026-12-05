# Ulang eksperimen RushTix di lingkungan tenang (Run 8 + soak + verifikasi)
Status: DITUNDA · Service: RushTix eksperimen · Diperbarui: 2026-12-04 20:40

## Sedang dikerjakan
Run 1–9 selesai dan tercatat di docs/hasil-eksperimen.md (+ dokumentasi lengkap & 8 PDF penjelasan tes).
Run 8 (tuning cache) TIDAK MEYAKINKAN karena disk VM Docker macet intermiten (CHANGELOG_FIXES #3, PENDING).
Run 9 (soak 60 mnt, `20261204-192931_soak_safe`): ketahanan sah (RAM datar, tanpa degradasi, data konsisten),
tetapi latensi TIDAK SAH karena `task-tracker-control-plane` memakai 45–65% CPU (biaya CPU/request ±1,4–1,6×).

## Status terakhir
- Kokoh: overselling naive vs safe tepat (8/8), kapasitas C≈300 order/s (CPU Node 1 core), spike 3× C → 40–51% beli tak terlayani,
  soak tanpa memory leak/degradasi.
- Tidak kokoh: pra-buka melanggar SLO (pagi ya, malam tidak), recovery 5–150 dtk, latensi soak.
- Bukti lingkungan: pgbench tanpa beban uji turun dari ±2.000 ke 200–440 commit/dtk selama ±25 dtk (I/O);
  soak: CPU direbut container lain (menit 58 saat container itu tenang: p95 beli 6 ms).

## Keputusan penting
- Menunggu pemilik project: boleh menghentikan container project lain (`task-tracker-control-plane`, `studmate-postgres`) selama pengujian?

## Langkah berikutnya (bila disetujui)
1. `docker stop task-tracker-control-plane studmate-postgres`
2. Cek lingkungan: pgbench 90 dtk (lihat Fix #3) harus stabil.
3. Ulangi dengan `-FreshDb`: load (baseline baru), capacity ×2 (cache 0 vs 1000, STEPS=14), spike C ×2 (cache 0 vs 1000).
4. Opsional: soak ulang `-Test soak -FreshDb -K6Env @{C=300}` (±62 mnt) untuk angka latensi yang sah.
5. Perbarui docs/hasil-eksperimen.md, docs/dokumentasi-project-rushtix.md (+PDF), docs/penjelasan-tes/07 & 08 (+PDF); tutup Fix #3.
6. Nyalakan kembali container project lain.

## Jangan lakukan
- Jangan bandingkan run sebelum/sesudah yang tidak sama-sama memakai -FreshDb dan lingkungan yang sama.
- Jangan simpulkan dampak cache terhadap pembelian dari run 20261203-231837/233601 (TIDAK SAH).
- Jangan pakai angka latensi soak `192931` sebagai performa RushTix (CPU host direbut).
- Skrip tren per menit soak dan pembuat PDF ada di scratchpad (bisa terhapus); docker-stats.jsonl di folder run mencatat CPU semua container.

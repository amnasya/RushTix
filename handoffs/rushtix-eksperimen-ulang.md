# Ulang eksperimen RushTix di lingkungan tenang (Run 8 + verifikasi)
Status: DITUNDA · Service: RushTix eksperimen · Diperbarui: 2026-12-04 01:40

## Sedang dikerjakan
Implementasi selesai (14 task). Run 1–7 selesai dan tercatat di docs/hasil-eksperimen.md.
Run 8 (tuning cache) TIDAK MEYAKINKAN karena disk VM Docker macet intermiten (CHANGELOG_FIXES #3, PENDING).

## Status terakhir
- Kokoh: overselling naive vs safe tepat (8/8), kapasitas C≈300 order/s (CPU Node 1 core), spike 3× C → 40–51% beli tak terlayani.
- Tidak kokoh: pra-buka melanggar SLO (pagi ya, malam tidak), recovery 15–160 dtk.
- Bukti lingkungan: pgbench tanpa beban uji turun dari ±2.000 ke 200–440 commit/dtk selama ±25 dtk.

## Catatan setelah review akhir
- Cache sudah diperbaiki (single-flight, Fix #4), jadi Run 8 ulang akan menguji versi cache yang benar.
- C dan recovery sudah memakai definisi terkoreksi (Fix #4); analyze.js ulang bila ada run baru.

## Keputusan penting
- Menunggu pemilik project: boleh menghentikan container project lain (`task-tracker-control-plane`, `studmate-postgres`) selama pengujian?

## Langkah berikutnya (bila disetujui)
1. `docker stop task-tracker-control-plane studmate-postgres`
2. Cek lingkungan: pgbench 90 dtk (lihat Fix #3) harus stabil.
3. Ulangi dengan `-FreshDb`: load (baseline baru), capacity ×2 (cache 0 vs 1000, STEPS=14), spike C ×2 (cache 0 vs 1000), lalu perbarui docs/hasil-eksperimen.md dan tutup Fix #3.
4. Nyalakan kembali container project lain.

## Jangan lakukan
- Jangan bandingkan run sebelum/sesudah yang tidak sama-sama memakai -FreshDb dan lingkungan yang sama.
- Jangan simpulkan dampak cache terhadap pembelian dari run 20261203-231837/233601 (TIDAK SAH).

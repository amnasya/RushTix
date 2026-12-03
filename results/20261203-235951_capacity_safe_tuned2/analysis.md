# Analisis 20261203-235951_capacity_safe_tuned2

- Tes: **capacity** · Mode: **safe** · Durasi data: 982 detik
- Konfigurasi: pool=10, cacheMs=1000, k6Env={"STEPS":14}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 460% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 1080721 | 1100.3 | 8.6 ms | 2204.2 ms | 7225.4 ms | 0.76% | 1092.0 |
| order | 245262 | 249.7 | 1932.4 ms | 8845.5 ms | 10000.5 ms | 3.95% | 239.8 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 235562 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 17883 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 1456000 | 1072538 | 383462 (26.34%) |
| order | 364000 | 235562 | 128438 (35.29%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **494000**

## Anak tangga kapasitas

| Laju beli (order/s) | Laju cek kuota (req/s) | p95 cek kuota | p95 beli | Error | Beli sukses/detik | Dropped |
|---|---|---|---|---|---|---|
| 50 | 200 | 2.6 ms | 4240.1 ms | 0.00% | 48.2 | 300 |
| 100 | 400 | 10000.1 ms | 10000.7 ms | 12.89% | 54.0 | 7881 |
| 150 | 600 | 6.1 ms | 5020.4 ms | 0.12% | 147.6 | 520 |
| 200 | 800 | 1.8 ms | 10000.1 ms | 3.21% | 157.1 | 8897 |
| 250 | 1000 | 1.6 ms | 8.2 ms | 0.00% | 250.0 | 0 |
| 300 | 1200 | 5.3 ms | 479.3 ms | 0.00% | 290.1 | 1537 |
| 350 | 1400 | 4038.7 ms | 9999.4 ms | 3.93% | 228.0 | 30258 |
| 400 | 1600 | 1598.2 ms | 10000.2 ms | 4.54% | 249.3 | 32560 |
| 450 | 1800 | 2366.3 ms | 2995.0 ms | 0.00% | 364.7 | 27085 |
| 500 | 2000 | 2755.9 ms | 3949.0 ms | 0.00% | 365.2 | 31716 |
| 550 | 2200 | 2336.8 ms | 10000.2 ms | 0.90% | 266.5 | 47062 |
| 600 | 2400 | 2112.8 ms | 3444.4 ms | 0.00% | 382.0 | 54805 |
| 650 | 2600 | 2373.5 ms | 10000.2 ms | 3.83% | 267.8 | 92218 |
| 700 | 2800 | 2363.2 ms | 9252.5 ms | 0.23% | 280.4 | 99101 |

**C = tidak ada (anak tangga pertama sudah gagal)** (anak tangga terakhir sebelum kegagalan pertama yang memenuhi: p95 cek kuota < 500 ms, p95 beli < 1000 ms, error < 1%, dropped ≤ 1% dari request yang direncanakan)

> **Peringatan:** ada anak tangga yang lolos SETELAH anak tangga yang gagal. Ini tidak wajar untuk beban yang naik terus dan biasanya tanda gangguan lingkungan. Hasil run ini perlu dicurigai.


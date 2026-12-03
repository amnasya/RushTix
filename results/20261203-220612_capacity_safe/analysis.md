# Analisis 20261203-220612_capacity_safe

- Tes: **capacity** · Mode: **safe** · Durasi data: 700 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 202% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 566233 | 808.6 | 28.1 ms | 1166.8 ms | 1271.8 ms | 0.00% | 808.6 |
| order | 189294 | 270.3 | 915.2 ms | 1224.9 ms | 1308.3 ms | 0.00% | 270.3 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 189294 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 760000 | 566233 | 193767 (25.50%) |
| order | 190000 | 189294 | 706 (0.37%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **194467**

## Anak tangga kapasitas

| Laju beli (order/s) | Laju cek kuota (req/s) | p95 cek kuota | p95 beli | Error | Beli sukses/detik | Dropped |
|---|---|---|---|---|---|---|
| 50 | 200 | 1.9 ms | 4.3 ms | 0.00% | 50.0 | 0 |
| 100 | 400 | 1.9 ms | 3.7 ms | 0.00% | 100.0 | 0 |
| 150 | 600 | 2.0 ms | 4.1 ms | 0.00% | 150.0 | 0 |
| 200 | 800 | 2.3 ms | 4.2 ms | 0.00% | 200.0 | 0 |
| 250 | 1000 | 14.3 ms | 21.5 ms | 0.00% | 249.7 | 116 |
| 300 | 1200 | 26.2 ms | 31.8 ms | 0.00% | 300.0 | 0 |
| 350 | 1400 | 971.9 ms | 977.5 ms | 0.00% | 343.8 | 16749 |
| 400 | 1600 | 1077.4 ms | 1088.5 ms | 0.00% | 397.5 | 35286 |
| 450 | 1800 | 1168.9 ms | 1187.5 ms | 0.00% | 448.2 | 51829 |
| 500 | 2000 | 1308.3 ms | 1317.8 ms | 0.00% | 500.5 | 68304 |

**C = 300 order/s** (anak tangga terakhir sebelum kegagalan pertama yang memenuhi: p95 cek kuota < 500 ms, p95 beli < 1000 ms, error < 1%, dropped ≤ 1% dari request yang direncanakan)


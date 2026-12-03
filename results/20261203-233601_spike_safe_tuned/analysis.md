# Analisis 20261203-233601_spike_safe_tuned

- Tes: **spike** · Mode: **safe** · Durasi data: 605 detik
- Konfigurasi: pool=10, cacheMs=1000, k6Env={"C":300}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 387% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 215119 | 355.7 | 0.7 ms | 89.7 ms | 9225.0 ms | 0.81% | 352.8 |
| order | 17647 | 29.2 | 2225.7 ms | 9997.6 ms | 10000.8 ms | 8.11% | 24.8 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 15024 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 1191 |
| server_errors | 0 |
| timeouts | 3164 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 260000 | 213387 | 46613 (17.93%) |
| order | 54453 | 16215 | 38238 (70.22%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **81686**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| normal | 0–120 | availability | 20.0 | 1.7 ms | 0.00% | 20.0 | 0 |
| normal | 0–120 | order | 0.0 | 14.9 ms | 0.00% | 0.0 | 0 |
| pra_buka | 120–240 | availability | 1316.0 | 4.7 ms | 0.00% | 1316.0 | 15 |
| pra_buka | 120–240 | order | 9.9 | 7.3 ms | 0.00% | 0.0 | 15 |
| buka | 240–300 | availability | 759.2 | 8176.1 ms | 3.78% | 730.5 | 80024 |
| buka | 240–300 | order | 202.8 | 9998.2 ms | 11.60% | 179.3 | 80024 |
| pemulihan | 300–605 | availability | 30.3 | 1878.4 ms | 0.11% | 30.3 | 1647 |
| pemulihan | 300–605 | order | 14.0 | 2614.5 ms | 0.47% | 14.0 | 1647 |

## Recovery time

**112 detik** setelah lonjakan berakhir (detik ke-300): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.


# Analisis 20261203-225416_spike_safe

- Tes: **spike** · Mode: **safe** · Durasi data: 605 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"C":300}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 234% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 180919 | 299.1 | 28.1 ms | 2324.0 ms | 4554.4 ms | 0.00% | 299.1 |
| order | 27583 | 45.6 | 2051.1 ms | 4747.2 ms | 5946.7 ms | 0.00% | 43.6 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 26391 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 1191 |
| server_errors | 0 |
| timeouts | 1 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 260000 | 180919 | 79081 (30.42%) |
| order | 54453 | 27582 | 26871 (49.35%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **105950**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| normal | 0–120 | availability | 20.0 | 2.6 ms | 0.00% | 20.0 | 0 |
| normal | 0–120 | order | 0.0 | 1.5 ms | 0.00% | 0.0 | 0 |
| pra_buka | 120–240 | availability | 1198.0 | 1082.5 ms | 0.00% | 1198.0 | 13693 |
| pra_buka | 120–240 | order | 9.9 | 680.0 ms | 0.00% | 0.0 | 13693 |
| buka | 240–300 | availability | 431.9 | 4726.6 ms | 0.00% | 431.9 | 89810 |
| buka | 240–300 | order | 372.8 | 4965.1 ms | 0.00% | 372.8 | 89810 |
| pemulihan | 300–605 | availability | 29.0 | 2518.4 ms | 0.00% | 29.0 | 2447 |
| pemulihan | 300–605 | order | 13.2 | 2674.4 ms | 0.02% | 13.2 | 2447 |

## Recovery time

**150 detik** setelah lonjakan berakhir (detik ke-300): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.


# Analisis 20261204-002750_spike_safe_tuned2

- Tes: **spike** · Mode: **safe** · Durasi data: 605 detik
- Konfigurasi: pool=10, cacheMs=1000, k6Env={"C":300}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 230% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 224592 | 371.3 | 0.8 ms | 43.9 ms | 7641.1 ms | 0.74% | 368.6 |
| order | 16427 | 27.2 | 2401.1 ms | 10000.1 ms | 10000.9 ms | 11.88% | 22.0 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 13284 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 1191 |
| server_errors | 0 |
| timeouts | 3609 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 260000 | 222935 | 37065 (14.26%) |
| order | 54453 | 14475 | 39978 (73.42%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **73433**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| normal | 0–120 | availability | 20.0 | 1.6 ms | 0.00% | 20.0 | 0 |
| normal | 0–120 | order | 0.0 | 3.0 ms | 0.00% | 0.0 | 0 |
| pra_buka | 120–240 | availability | 1311.8 | 1.6 ms | 0.00% | 1311.8 | 485 |
| pra_buka | 120–240 | order | 9.9 | 3.0 ms | 0.00% | 0.0 | 485 |
| buka | 240–300 | availability | 921.1 | 5660.7 ms | 3.00% | 893.5 | 71872 |
| buka | 240–300 | order | 185.7 | 10000.2 ms | 17.47% | 153.3 | 71872 |
| pemulihan | 300–605 | availability | 31.2 | 1866.6 ms | 0.00% | 31.2 | 1076 |
| pemulihan | 300–605 | order | 13.4 | 2534.2 ms | 0.15% | 13.4 | 1076 |

## Recovery time

**62 detik** setelah lonjakan berakhir (detik ke-300): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.


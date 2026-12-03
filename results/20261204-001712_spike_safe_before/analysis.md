# Analisis 20261204-001712_spike_safe_before

- Tes: **spike** · Mode: **safe** · Durasi data: 605 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"C":300}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 217% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 202899 | 335.4 | 1.8 ms | 1832.8 ms | 2212.0 ms | 0.00% | 335.4 |
| order | 31975 | 52.9 | 1715.8 ms | 2277.5 ms | 6938.7 ms | 0.00% | 50.9 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 30784 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 1191 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 260000 | 202899 | 57101 (21.96%) |
| order | 54453 | 31975 | 22478 (41.28%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **79578**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| normal | 0–120 | availability | 20.0 | 2.5 ms | 0.00% | 20.0 | 0 |
| normal | 0–120 | order | 0.0 | 2.8 ms | 0.00% | 0.0 | 0 |
| pra_buka | 120–240 | availability | 1315.4 | 10.4 ms | 0.00% | 1315.4 | 56 |
| pra_buka | 120–240 | order | 9.9 | 5.7 ms | 0.00% | 0.0 | 56 |
| buka | 240–300 | availability | 556.3 | 2256.1 ms | 0.00% | 556.3 | 77854 |
| buka | 240–300 | order | 440.0 | 2296.5 ms | 0.00% | 440.0 | 77854 |
| pemulihan | 300–605 | availability | 30.4 | 1734.8 ms | 0.00% | 30.4 | 1668 |
| pemulihan | 300–605 | order | 14.4 | 1769.4 ms | 0.00% | 14.4 | 1668 |

## Recovery time

**5 detik** setelah lonjakan berakhir (detik ke-300): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.


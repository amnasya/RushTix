# Analisis 20261203-224352_spike_safe

- Tes: **spike** · Mode: **safe** · Durasi data: 605 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"C":300}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 177% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 185237 | 306.2 | 235.9 ms | 2244.0 ms | 2868.6 ms | 0.00% | 306.2 |
| order | 27131 | 44.9 | 2021.8 ms | 3042.3 ms | 8135.7 ms | 0.00% | 42.9 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 25940 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 1191 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 260000 | 185237 | 74763 (28.75%) |
| order | 54453 | 27131 | 27322 (50.18%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **102084**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| normal | 0–120 | availability | 20.0 | 2.7 ms | 0.00% | 20.0 | 0 |
| normal | 0–120 | order | 0.0 | 1.9 ms | 0.00% | 0.0 | 0 |
| pra_buka | 120–240 | availability | 1212.3 | 969.5 ms | 0.00% | 1212.3 | 12416 |
| pra_buka | 120–240 | order | 9.9 | 531.4 ms | 0.00% | 0.0 | 12416 |
| buka | 240–300 | availability | 479.1 | 2782.2 ms | 0.00% | 479.1 | 86833 |
| buka | 240–300 | order | 367.5 | 2909.2 ms | 0.00% | 367.5 | 86833 |
| pemulihan | 300–605 | availability | 28.3 | 2977.1 ms | 0.00% | 28.3 | 2835 |
| pemulihan | 300–605 | order | 12.7 | 3125.7 ms | 0.00% | 12.7 | 2835 |

## Recovery time

**69 detik** setelah lonjakan berakhir (detik ke-300): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.


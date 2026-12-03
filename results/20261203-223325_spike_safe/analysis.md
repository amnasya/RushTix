# Analisis 20261203-223325_spike_safe

- Tes: **spike** · Mode: **safe** · Durasi data: 605 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"C":300}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 256% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 190856 | 315.5 | 212.6 ms | 1908.3 ms | 2775.7 ms | 0.00% | 315.5 |
| order | 33005 | 54.6 | 1711.9 ms | 2846.2 ms | 3319.1 ms | 0.00% | 52.6 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 31815 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 1190 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 260000 | 190856 | 69144 (26.59%) |
| order | 54453 | 33005 | 21448 (39.39%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **90590**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| normal | 0–120 | availability | 20.0 | 2.9 ms | 0.00% | 20.0 | 0 |
| normal | 0–120 | order | 0.0 | 8.8 ms | 0.00% | 0.0 | 0 |
| pra_buka | 120–240 | availability | 1214.1 | 929.6 ms | 0.00% | 1214.1 | 12217 |
| pra_buka | 120–240 | order | 9.9 | 540.3 ms | 0.00% | 0.0 | 12217 |
| buka | 240–300 | availability | 557.1 | 2826.3 ms | 0.00% | 557.1 | 76737 |
| buka | 240–300 | order | 457.9 | 2907.8 ms | 0.00% | 457.9 | 76737 |
| pemulihan | 300–605 | availability | 30.6 | 1890.9 ms | 0.00% | 30.6 | 1636 |
| pemulihan | 300–605 | order | 14.2 | 1939.5 ms | 0.00% | 14.2 | 1636 |

## Recovery time

**9 detik** setelah lonjakan berakhir (detik ke-300): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.


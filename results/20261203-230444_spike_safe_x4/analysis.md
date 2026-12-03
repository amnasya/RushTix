# Analisis 20261203-230444_spike_safe_x4

- Tes: **spike** · Mode: **safe** · Durasi data: 605 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"C":300,"PEAK_MULT":4}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 298% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 173070 | 286.1 | 4.5 ms | 2047.8 ms | 9999.7 ms | 1.08% | 283.0 |
| order | 21089 | 34.9 | 1900.4 ms | 10000.4 ms | 10002.6 ms | 8.98% | 29.8 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 18007 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 1189 |
| server_errors | 0 |
| timeouts | 3760 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 260000 | 171203 | 88797 (34.15%) |
| order | 71703 | 19196 | 52507 (73.23%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **137543**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| normal | 0–120 | availability | 20.0 | 2.4 ms | 0.00% | 20.0 | 0 |
| normal | 0–120 | order | 0.0 | 1.4 ms | 0.00% | 0.0 | 0 |
| pra_buka | 120–240 | availability | 1163.6 | 1274.4 ms | 0.00% | 1163.6 | 18234 |
| pra_buka | 120–240 | order | 9.9 | 789.5 ms | 0.00% | 0.0 | 18234 |
| buka | 240–300 | availability | 395.0 | 8980.1 ms | 4.00% | 379.2 | 113352 |
| buka | 240–300 | order | 285.4 | 9999.3 ms | 5.66% | 269.2 | 113352 |
| pemulihan | 300–605 | availability | 24.1 | 10000.8 ms | 12.51% | 21.0 | 5957 |
| pemulihan | 300–605 | order | 9.1 | 10002.9 ms | 33.27% | 6.1 | 5957 |

## Recovery time

**85 detik** setelah lonjakan berakhir (detik ke-300): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.


# Analisis 20261203-221832_stress_safe

- Tes: **stress** · Mode: **safe** · Durasi data: 869 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"C":300}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 297% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 515027 | 592.5 | 995.3 ms | 1227.9 ms | 2397.3 ms | 0.00% | 592.5 |
| order | 201619 | 231.9 | 1042.4 ms | 1374.9 ms | 3312.5 ms | 0.00% | 231.9 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 201619 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 822600 | 515027 | 307573 (37.39%) |
| order | 205650 | 201619 | 4031 (1.96%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **311602**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| naik | 0–240 | availability | 657.5 | 994.2 ms | 0.00% | 657.5 | 22880 |
| naik | 0–240 | order | 184.5 | 1024.4 ms | 0.00% | 184.5 | 22880 |
| tahan | 240–540 | availability | 890.9 | 1268.3 ms | 0.00% | 890.9 | 275294 |
| tahan | 240–540 | order | 439.8 | 1380.7 ms | 0.00% | 439.8 | 275294 |
| turun | 540–570 | availability | 603.4 | 5531.4 ms | 0.00% | 603.4 | 13428 |
| turun | 540–570 | order | 247.9 | 5811.4 ms | 0.00% | 247.9 | 13428 |
| pemulihan | 570–870 | availability | 239.5 | 3.5 ms | 0.00% | 239.5 | 0 |
| pemulihan | 570–870 | order | 59.9 | 7.6 ms | 0.00% | 59.9 | 0 |

## Recovery time

**18 detik** setelah lonjakan berakhir (detik ke-540): sejak saat itu p95 (jendela 10 detik) ≤ maks(1,2× baseline, baseline + 50 ms) dan error < 1%, bertahan 30 detik.


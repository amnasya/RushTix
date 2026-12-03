# Analisis 20261203-234808_load_safe_diagcache

- Tes: **load** · Mode: **safe** · Durasi data: 70 detik
- Konfigurasi: pool=10, cacheMs=1000, k6Env={"DURATION":60,"ORDER_RATE":50,"WARMUP":5,"AVAIL_RATE":200}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 89% → valid (k6 tidak jenuh)

## Statistik per endpoint

(5 detik pertama dibuang sebagai warm-up)

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 10274 | 158.1 | 1.0 ms | 9998.3 ms | 9999.5 ms | 7.67% | 146.0 |
| order | 2413 | 37.1 | 5.6 ms | 10000.4 ms | 10001.0 ms | 25.40% | 27.7 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 1982 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 1401 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 12000 | 10258 | 1742 (14.52%) |
| order | 3000 | 1982 | 1018 (33.93%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **1360**

## Baseline

p95 baseline: availability 9998.3 ms, order 10000.4 ms


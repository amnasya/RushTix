# Analisis 20261203-213632_load_safe

- Tes: **load** · Mode: **safe** · Durasi data: 300 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={}, k6 exit=0, commit=d2a6576
- CPU maksimum container k6: 7% → valid (k6 tidak jenuh)

## Statistik per endpoint

(60 detik pertama dibuang sebagai warm-up)

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 4800 | 20.0 | 1.6 ms | 2.3 ms | 2.7 ms | 0.00% | 20.0 |
| order | 1200 | 5.0 | 6.8 ms | 8.7 ms | 16.2 ms | 0.00% | 5.0 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 1500 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 6000 | 6001 | 0 (0.00%) |
| order | 1500 | 1500 | 0 (0.00%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **0**

## Baseline

p95 baseline: availability 2.3 ms, order 8.7 ms


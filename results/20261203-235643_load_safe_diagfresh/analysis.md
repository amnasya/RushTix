# Analisis 20261203-235643_load_safe_diagfresh

- Tes: **load** · Mode: **safe** · Durasi data: 60 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"DURATION":60,"ORDER_RATE":50,"WARMUP":5,"AVAIL_RATE":200}, k6 exit=0, commit=d2a6576
- CPU maksimum container k6: 24% → valid (k6 tidak jenuh)

## Statistik per endpoint

(5 detik pertama dibuang sebagai warm-up)

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 10996 | 200.0 | 1.6 ms | 2.4 ms | 3.1 ms | 0.00% | 200.0 |
| order | 2750 | 50.0 | 3.9 ms | 11.1 ms | 44.6 ms | 0.00% | 50.0 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 3001 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 12000 | 12001 | 0 (0.00%) |
| order | 3000 | 3001 | 0 (0.00%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **0**

## Baseline

p95 baseline: availability 2.4 ms, order 11.1 ms


# Analisis 20261203-235259_load_safe_diagcache2

- Tes: **load** · Mode: **safe** · Durasi data: 60 detik
- Konfigurasi: pool=10, cacheMs=1000, k6Env={"DURATION":60,"ORDER_RATE":50,"WARMUP":5,"AVAIL_RATE":200}, k6 exit=0, commit=d2a6576
- CPU maksimum container k6: 24% → valid (k6 tidak jenuh)

## Statistik per endpoint

(5 detik pertama dibuang sebagai warm-up)

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 10985 | 199.3 | 0.9 ms | 1.6 ms | 2.7 ms | 0.00% | 199.3 |
| order | 2745 | 49.8 | 4.2 ms | 115.0 ms | 295.3 ms | 0.00% | 49.8 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 2980 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 12000 | 11968 | 32 (0.27%) |
| order | 3000 | 2980 | 20 (0.67%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **54**

## Baseline

p95 baseline: availability 1.6 ms, order 115.0 ms


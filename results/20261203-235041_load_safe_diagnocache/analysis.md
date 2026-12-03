# Analisis 20261203-235041_load_safe_diagnocache

- Tes: **load** · Mode: **safe** · Durasi data: 60 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"DURATION":60,"ORDER_RATE":50,"WARMUP":5,"AVAIL_RATE":200}, k6 exit=0, commit=d2a6576
- CPU maksimum container k6: 30% → valid (k6 tidak jenuh)

## Statistik per endpoint

(5 detik pertama dibuang sebagai warm-up)

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 10972 | 199.6 | 1.9 ms | 3.7 ms | 106.4 ms | 0.00% | 199.6 |
| order | 2739 | 49.8 | 9.3 ms | 123.1 ms | 308.0 ms | 0.00% | 49.8 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 2990 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 12000 | 11976 | 24 (0.20%) |
| order | 3000 | 2990 | 10 (0.33%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **36**

## Baseline

p95 baseline: availability 3.7 ms, order 123.1 ms


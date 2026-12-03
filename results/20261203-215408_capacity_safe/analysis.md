# Analisis 20261203-215408_capacity_safe

- Tes: **capacity** · Mode: **safe** · Durasi data: 701 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 199% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 556391 | 794.2 | 6.0 ms | 1206.5 ms | 1382.3 ms | 0.00% | 794.2 |
| order | 189004 | 269.8 | 946.7 ms | 1286.5 ms | 1508.4 ms | 0.00% | 269.8 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 189004 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 760000 | 556391 | 203609 (26.79%) |
| order | 190000 | 189004 | 996 (0.52%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **204597**

## Anak tangga kapasitas

| Laju beli (order/s) | Laju cek kuota (req/s) | p95 cek kuota | p95 beli | Error | Beli sukses/detik | Dropped |
|---|---|---|---|---|---|---|
| 50 | 200 | 2.0 ms | 4.7 ms | 0.00% | 50.0 | 0 |
| 100 | 400 | 1.9 ms | 3.7 ms | 0.00% | 100.0 | 0 |
| 150 | 600 | 2.0 ms | 4.1 ms | 0.00% | 150.0 | 0 |
| 200 | 800 | 2.4 ms | 4.4 ms | 0.00% | 200.0 | 0 |
| 250 | 1000 | 4.4 ms | 7.1 ms | 0.00% | 250.0 | 0 |
| 300 | 1200 | 34.9 ms | 41.4 ms | 0.00% | 299.8 | 57 |
| 350 | 1400 | 1332.1 ms | 1472.3 ms | 0.00% | 332.4 | 25803 |
| 400 | 1600 | 1101.8 ms | 1114.5 ms | 0.00% | 399.4 | 35089 |
| 450 | 1800 | 1182.8 ms | 1199.8 ms | 0.00% | 449.9 | 51684 |
| 500 | 2000 | 1425.8 ms | 1459.1 ms | 0.00% | 496.9 | 70201 |

**C = 300 order/s** (anak tangga terakhir sebelum kegagalan pertama yang memenuhi: p95 cek kuota < 500 ms, p95 beli < 1000 ms, error < 1%, dropped ≤ 1% dari request yang direncanakan)


# Analisis 20261203-231837_capacity_safe_tuned

- Tes: **capacity** · Mode: **safe** · Durasi data: 990 detik
- Konfigurasi: pool=10, cacheMs=1000, k6Env={"STEPS":14}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 412% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 902272 | 911.8 | 18.4 ms | 3700.1 ms | 10000.1 ms | 2.02% | 893.4 |
| order | 171016 | 172.8 | 2682.5 ms | 10000.3 ms | 10001.3 ms | 16.41% | 144.5 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 142949 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 46315 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 1456000 | 884024 | 571976 (39.28%) |
| order | 364000 | 142949 | 221051 (60.73%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **746696**

## Anak tangga kapasitas

| Laju beli (order/s) | Laju cek kuota (req/s) | p95 cek kuota | p95 beli | Error | Beli sukses/detik | Dropped |
|---|---|---|---|---|---|---|
| 50 | 200 | 2481.5 ms | 9997.8 ms | 1.03% | 43.1 | 559 |
| 100 | 400 | 18.6 ms | 4328.1 ms | 0.00% | 97.2 | 1556 |
| 150 | 600 | 9998.8 ms | 9999.8 ms | 14.50% | 90.9 | 18523 |
| 200 | 800 | 3804.8 ms | 10000.3 ms | 3.84% | 145.6 | 9283 |
| 250 | 1000 | 45.2 ms | 10000.2 ms | 2.87% | 201.3 | 6523 |
| 300 | 1200 | 4562.7 ms | 7787.3 ms | 0.00% | 252.8 | 20917 |
| 350 | 1400 | 2885.6 ms | 10000.1 ms | 2.54% | 245.8 | 30495 |
| 400 | 1600 | 3903.1 ms | 9999.9 ms | 3.04% | 169.6 | 47253 |
| 450 | 1800 | 3229.5 ms | 10000.1 ms | 3.41% | 261.9 | 49224 |
| 500 | 2000 | 5392.8 ms | 10000.5 ms | 5.07% | 169.0 | 79116 |
| 550 | 2200 | 8949.5 ms | 10000.5 ms | 8.04% | 156.0 | 103233 |
| 600 | 2400 | 4343.5 ms | 10000.7 ms | 2.38% | 119.1 | 82413 |
| 650 | 2600 | 2974.9 ms | 10001.2 ms | 3.92% | 104.7 | 88220 |
| 700 | 2800 | 6230.0 ms | 10078.2 ms | 11.39% | 0.2 | 124700 |

**C = tidak ada (anak tangga pertama sudah gagal)** (anak tangga terakhir sebelum kegagalan pertama yang memenuhi: p95 cek kuota < 500 ms, p95 beli < 1000 ms, error < 1%, dropped ≤ 1% dari request yang direncanakan)


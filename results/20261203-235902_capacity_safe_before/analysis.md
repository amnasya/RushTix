# Analisis 20261203-235902_capacity_safe_before

- Tes: **capacity** · Mode: **safe** · Durasi data: 21 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"STEPS":14}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 157% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 1898 | 91.8 | 923.2 ms | 9998.2 ms | 9998.9 ms | 10.27% | 82.3 |
| order | 533 | 25.8 | 1489.4 ms | 9998.2 ms | 9998.7 ms | 10.32% | 23.1 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 478 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 250 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 1456000 | 1703 | 1454297 (99.88%) |
| order | 364000 | 478 | 363522 (99.87%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **1565**

## Anak tangga kapasitas

| Laju beli (order/s) | Laju cek kuota (req/s) | p95 cek kuota | p95 beli | Error | Beli sukses/detik | Dropped |
|---|---|---|---|---|---|---|
| 50 | 200 | 9998.4 ms | 9998.2 ms | 13.25% | 6.3 | 1279 |

**C = tidak ada (anak tangga pertama sudah gagal)** (anak tangga terakhir sebelum kegagalan pertama yang memenuhi: p95 cek kuota < 500 ms, p95 beli < 1000 ms, error < 1%, dropped ≤ 1% dari request yang direncanakan)


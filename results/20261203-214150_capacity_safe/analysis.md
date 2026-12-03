# Analisis 20261203-214150_capacity_safe

- Tes: **capacity** · Mode: **safe** · Durasi data: 700 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={}, k6 exit=99, commit=d2a6576
- CPU maksimum container k6: 193% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 551073 | 786.7 | 456.0 ms | 1210.4 ms | 1433.1 ms | 0.00% | 786.7 |
| order | 188953 | 269.8 | 960.0 ms | 1272.4 ms | 1664.0 ms | 0.00% | 269.8 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 188953 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 760000 | 551073 | 208927 (27.49%) |
| order | 190000 | 188953 | 1047 (0.55%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **209960**

## Anak tangga kapasitas

| Laju beli (order/s) | Laju cek kuota (req/s) | p95 cek kuota | p95 beli | Error | Beli sukses/detik | Dropped |
|---|---|---|---|---|---|---|
| 50 | 200 | 2.0 ms | 4.5 ms | 0.00% | 50.0 | 0 |
| 100 | 400 | 1.8 ms | 3.8 ms | 0.00% | 100.0 | 0 |
| 150 | 600 | 2.1 ms | 4.2 ms | 0.00% | 150.0 | 0 |
| 200 | 800 | 2.4 ms | 4.4 ms | 0.00% | 200.0 | 0 |
| 250 | 1000 | 4.0 ms | 6.5 ms | 0.00% | 250.0 | 0 |
| 300 | 1200 | 818.3 ms | 863.4 ms | 0.00% | 287.2 | 3716 |
| 350 | 1400 | 1115.4 ms | 1138.0 ms | 0.00% | 350.9 | 21371 |
| 400 | 1600 | 1187.8 ms | 1205.7 ms | 0.00% | 397.9 | 36992 |
| 450 | 1800 | 1185.3 ms | 1197.3 ms | 0.00% | 448.7 | 51435 |
| 500 | 2000 | 1652.4 ms | 1686.7 ms | 0.00% | 493.2 | 70904 |

**C = 250 order/s** (anak tangga terakhir sebelum kegagalan pertama yang memenuhi: p95 cek kuota < 500 ms, p95 beli < 1000 ms, error < 1%, dropped ≤ 1% dari request yang direncanakan)


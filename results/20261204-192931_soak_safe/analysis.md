# Analisis 20261204-192931_soak_safe

- Tes: **soak** · Mode: **safe** · Durasi data: 3599 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={"C":300}, k6 exit=99, commit=f2c2128
- CPU maksimum container k6: 255% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| availability | 2394937 | 665.4 | 782.7 ms | 1975.0 ms | 7768.6 ms | 0.75% | 660.4 |
| order | 675680 | 187.7 | 921.8 ms | 4788.5 ms | 10000.1 ms | 2.59% | 182.9 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 658204 |
| orders_sold_out | 0 |
| orders_duplicate | 0 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 35352 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| availability | 2808000 | 2377061 | 430939 (15.35%) |
| order | 702000 | 658204 | 43796 (6.24%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **439385**

## Per fase

| Fase | Detik | Endpoint | RPS | p95 | Error | Sukses/detik | Dropped |
|---|---|---|---|---|---|---|---|
| soak | 0–3600 | availability | 665.3 | 1975.0 ms | 0.75% | 660.3 | 439225 |
| soak | 0–3600 | order | 187.7 | 4788.5 ms | 2.59% | 182.8 | 439225 |


# Analisis 20261203-231656_quota_safe

- Tes: **quota** · Mode: **safe** · Durasi data: 1 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={}, k6 exit=0, commit=d2a6576
- CPU maksimum container k6: 21% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| order | 550 | 1003.6 | 490.3 ms | 639.3 ms | 643.5 ms | 0.00% | 182.5 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 100 |
| orders_sold_out | 443 |
| orders_duplicate | 7 |
| orders_not_open | 0 |
| server_errors | 0 |
| timeouts | 0 |
| unexpected_responses | 0 |

## Beban ditawarkan vs terlayani

| Endpoint | Direncanakan (offered) | Terlayani tanpa error (served) | Tidak terlayani |
|---|---|---|---|
| order | 550 | 550 | 0 (0.00%) |

dropped_iterations (permintaan yang tidak sempat dikirim k6): **0**

## Verifikasi PostgreSQL

```
== 1. Kuota per kategori (jumlah_order harus <= quota, sold harus = jumlah_order) ==
 kategori_id | kategori | quota | sold | jumlah_order | ok_kuota | ok_sold 
-------------+----------+-------+------+--------------+----------+---------
           1 | Festival |   100 |  100 |          100 | t        | t
(1 row)

== 2. Pembelian ganda (user dengan lebih dari 1 order untuk konser yang sama) ==
 user_id | concert_id | jumlah 
---------+------------+--------
(0 rows)

== 3. Ringkasan ==
 total_order | total_kuota | tiket_melebihi_kuota | user_beli_ganda | order_ganda | kategori_sold_tidak_cocok | hasil 
-------------+-------------+----------------------+-----------------+-------------+---------------------------+-------
         100 |         100 |                    0 |               0 |           0 |                         0 | PASS
(1 row)
```


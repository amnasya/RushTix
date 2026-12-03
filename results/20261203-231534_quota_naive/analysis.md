# Analisis 20261203-231534_quota_naive

- Tes: **quota** · Mode: **naive** · Durasi data: 0 detik
- Konfigurasi: pool=10, cacheMs=0, k6Env={}, k6 exit=0, commit=d2a6576
- CPU maksimum container k6: 7% → valid (k6 tidak jenuh)

## Statistik per endpoint

| Endpoint | Request | RPS | p50 | p95 | p99 | Error (5xx+timeout) | Sukses/detik |
|---|---|---|---|---|---|---|---|
| order | 550 | 1108.9 | 653.3 ms | 838.4 ms | 856.9 ms | 0.00% | 1052.4 |

## Hasil pembelian (counter k6)

| Counter | Jumlah |
|---|---|
| orders_success | 522 |
| orders_sold_out | 0 |
| orders_duplicate | 28 |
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
           1 | Festival |   100 |    2 |          522 | f        | f
(1 row)

== 2. Pembelian ganda (user dengan lebih dari 1 order untuk konser yang sama) ==
 user_id | concert_id | jumlah 
---------+------------+--------
       1 |          1 |      2
      10 |          1 |      2
      11 |          1 |      2
      14 |          1 |      2
      17 |          1 |      2
      19 |          1 |      2
      20 |          1 |      2
      21 |          1 |      2
      22 |          1 |      2
      25 |          1 |      2
      26 |          1 |      2
      29 |          1 |      2
      31 |          1 |      2
      32 |          1 |      2
      35 |          1 |      2
      36 |          1 |      2
      39 |          1 |      2
      41 |          1 |      2
      42 |          1 |      2
      44 |          1 |      2
      49 |          1 |      2
      50 |          1 |      2
(22 rows)

== 3. Ringkasan ==
 total_order | total_kuota | tiket_melebihi_kuota | user_beli_ganda | order_ganda | kategori_sold_tidak_cocok | hasil 
-------------+-------------+----------------------+-----------------+-------------+---------------------------+-------
         522 |         100 |                  422 |              22 |          22 |                         1 | FAIL
(1 row)
```


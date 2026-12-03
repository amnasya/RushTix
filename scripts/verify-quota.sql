-- Verifikasi integritas kuota RushTix setelah uji kuota.
-- Jalankan: docker compose exec -T db psql -U rushtix -d rushtix < scripts/verify-quota.sql

\echo '== 1. Kuota per kategori (jumlah_order harus <= quota, sold harus = jumlah_order) =='
SELECT tc.id AS kategori_id, tc.name AS kategori, tc.quota, tc.sold,
       count(o.id)::int AS jumlah_order,
       count(o.id) <= tc.quota AS ok_kuota,
       tc.sold = count(o.id) AS ok_sold
FROM ticket_categories tc
LEFT JOIN orders o ON o.category_id = tc.id
GROUP BY tc.id
ORDER BY tc.id;

\echo '== 2. Pembelian ganda (user dengan lebih dari 1 order untuk konser yang sama) =='
SELECT user_id, concert_id, count(*)::int AS jumlah
FROM orders
GROUP BY user_id, concert_id
HAVING count(*) > 1
ORDER BY jumlah DESC, user_id
LIMIT 50;

\echo '== 3. Ringkasan =='
WITH per_kategori AS (
  SELECT tc.quota, tc.sold, count(o.id) AS jumlah_order
  FROM ticket_categories tc LEFT JOIN orders o ON o.category_id = tc.id
  GROUP BY tc.id
), duplikat AS (
  SELECT count(*) AS jumlah FROM orders GROUP BY user_id, concert_id HAVING count(*) > 1
)
SELECT
  (SELECT sum(jumlah_order) FROM per_kategori)::int AS total_order,
  (SELECT sum(quota) FROM per_kategori)::int AS total_kuota,
  (SELECT coalesce(sum(greatest(jumlah_order - quota, 0)), 0) FROM per_kategori)::int AS tiket_melebihi_kuota,
  (SELECT count(*) FROM duplikat)::int AS user_beli_ganda,
  (SELECT coalesce(sum(jumlah - 1), 0) FROM duplikat)::int AS order_ganda,
  (SELECT count(*) FROM per_kategori WHERE sold <> jumlah_order)::int AS kategori_sold_tidak_cocok,
  CASE WHEN (SELECT count(*) FROM per_kategori WHERE jumlah_order > quota OR sold <> jumlah_order) = 0
        AND (SELECT count(*) FROM duplikat) = 0
       THEN 'PASS' ELSE 'FAIL' END AS hasil;

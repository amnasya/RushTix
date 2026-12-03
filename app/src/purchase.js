const MESSAGES = {
  SALE_NOT_OPEN: 'Penjualan belum dibuka',
  NOT_FOUND: 'Pengguna atau kategori tidak ditemukan',
  SOLD_OUT: 'Tiket kategori ini sudah habis',
  ALREADY_PURCHASED: 'Anda sudah membeli tiket untuk konser ini',
  INVALID_REQUEST: 'Permintaan tidak valid',
  INTERNAL_ERROR: 'Terjadi kesalahan pada server',
};

const STATUS = { SALE_NOT_OPEN: 403, NOT_FOUND: 404, SOLD_OUT: 409, ALREADY_PURCHASED: 409 };

const UNIQUE_VIOLATION = '23505';

function failure(code) {
  return { status: STATUS[code], body: { code, message: MESSAGES[code] } };
}

function success(orderId, concertId, categoryId) {
  return { status: 201, body: { orderId: Number(orderId), concertId, categoryId } };
}

function validateOrderRequest(body) {
  if (!body || typeof body !== 'object') return null;
  const { email, categoryId } = body;
  if (typeof email !== 'string' || email.trim() === '') return null;
  if (!Number.isSafeInteger(categoryId) || categoryId < 1) return null;
  return { email, categoryId };
}

const LOOKUP_SQL = `
  SELECT u.id AS user_id, tc.id AS category_id, tc.concert_id, now() >= c.sale_opens_at AS sale_open
  FROM users u
  CROSS JOIN ticket_categories tc
  JOIN concerts c ON c.id = tc.concert_id
  WHERE u.email = $1 AND tc.id = $2`;

// Versi "sebelum diperbaiki": pola check-then-act tanpa transaksi.
// Di bawah konkurensi, beberapa request bisa lolos pengecekan bersamaan → overselling,
// pembelian ganda, dan nilai `sold` yang tidak cocok dengan jumlah order (lost update).
async function purchaseNaive(pool, { userId, concertId, categoryId }) {
  const category = await pool.query('SELECT quota, sold FROM ticket_categories WHERE id = $1', [categoryId]);
  const { quota, sold } = category.rows[0];
  if (sold >= quota) return failure('SOLD_OUT');

  const existing = await pool.query(
    'SELECT 1 FROM orders WHERE concert_id = $1 AND user_id = $2 LIMIT 1',
    [concertId, userId],
  );
  if (existing.rowCount > 0) return failure('ALREADY_PURCHASED');

  const order = await pool.query(
    'INSERT INTO orders (user_id, concert_id, category_id) VALUES ($1, $2, $3) RETURNING id',
    [userId, concertId, categoryId],
  );
  await pool.query('UPDATE ticket_categories SET sold = $1 WHERE id = $2', [sold + 1, categoryId]);
  return success(order.rows[0].id, concertId, categoryId);
}

// Versi "sesudah diperbaiki": satu transaksi, constraint unik + update kuota bersyarat yang atomik.
async function purchaseSafe(pool, { userId, concertId, categoryId }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let order;
    try {
      order = await client.query(
        'INSERT INTO orders (user_id, concert_id, category_id) VALUES ($1, $2, $3) RETURNING id',
        [userId, concertId, categoryId],
      );
    } catch (err) {
      if (err.code === UNIQUE_VIOLATION) {
        await client.query('ROLLBACK');
        return failure('ALREADY_PURCHASED');
      }
      throw err;
    }
    const updated = await client.query(
      'UPDATE ticket_categories SET sold = sold + 1 WHERE id = $1 AND sold < quota RETURNING id',
      [categoryId],
    );
    if (updated.rowCount === 0) {
      await client.query('ROLLBACK');
      return failure('SOLD_OUT');
    }
    await client.query('COMMIT');
    return success(order.rows[0].id, concertId, categoryId);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function purchase(pool, mode, { email, categoryId }) {
  const lookup = await pool.query(LOOKUP_SQL, [email, categoryId]);
  if (lookup.rowCount === 0) return failure('NOT_FOUND');
  const row = lookup.rows[0];
  if (!row.sale_open) return failure('SALE_NOT_OPEN');
  const input = { userId: row.user_id, concertId: row.concert_id, categoryId: row.category_id };
  return mode === 'naive' ? purchaseNaive(pool, input) : purchaseSafe(pool, input);
}

module.exports = { purchase, validateOrderRequest, MESSAGES };

const fs = require('node:fs');
const path = require('node:path');

const SCHEMA_SQL = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
const SAFE_CONSTRAINTS_SQL = fs.readFileSync(path.join(__dirname, '..', 'db', 'constraints-safe.sql'), 'utf8');

const CATEGORIES = [
  { name: 'Festival', price: 750000 },
  { name: 'CAT 1', price: 1500000 },
  { name: 'VIP', price: 3000000 },
];

const RESET_LIMITS = {
  categories: { min: 1, max: CATEGORIES.length, default: 3 },
  quotaPerCategory: { min: 1, max: 100000000, default: 100 },
  users: { min: 1, max: 2000000, default: 1000 },
  saleOpensInSeconds: { min: -86400, max: 86400, default: 60 },
};

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

function validateResetOptions(body) {
  const input = body && typeof body === 'object' ? body : {};
  const result = {};
  for (const [key, limit] of Object.entries(RESET_LIMITS)) {
    const value = input[key] === undefined ? limit.default : input[key];
    if (!Number.isInteger(value) || value < limit.min || value > limit.max) {
      throw new ValidationError(`${key} harus bilangan bulat ${limit.min}..${limit.max}`);
    }
    result[key] = value;
  }
  return result;
}

async function resetDatabase(pool, mode, options) {
  const { categories, quotaPerCategory, users, saleOpensInSeconds } = options;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(SCHEMA_SQL);
    if (mode === 'safe') await client.query(SAFE_CONSTRAINTS_SQL);

    const concert = await client.query(
      `INSERT INTO concerts (name, venue, starts_at, sale_opens_at)
       VALUES ('Aurora Night Live', 'Nusantara Arena', now() + interval '30 days', now() + make_interval(secs => $1))
       RETURNING id, sale_opens_at`,
      [saleOpensInSeconds],
    );
    const concertId = concert.rows[0].id;

    const categoryIds = [];
    for (const category of CATEGORIES.slice(0, categories)) {
      const row = await client.query(
        `INSERT INTO ticket_categories (concert_id, name, price, quota, sold)
         VALUES ($1, $2, $3, $4, 0) RETURNING id`,
        [concertId, category.name, category.price, quotaPerCategory],
      );
      categoryIds.push(row.rows[0].id);
    }

    await client.query(
      `INSERT INTO users (name, email)
       SELECT 'User ' || i, 'user' || lpad(i::text, greatest(5, length(i::text)), '0') || '@rushtix.test'
       FROM generate_series(1, $1) AS i`,
      [users],
    );

    // Jam buka dihitung SETELAH seed (clock_timestamp, bukan now() = awal transaksi), agar seed
    // ratusan ribu user tidak membuat penjualan dibuka lebih awal dari yang direncanakan skenario k6.
    const opens = await client.query(
      `UPDATE concerts SET sale_opens_at = clock_timestamp() + make_interval(secs => $2)
       WHERE id = $1 RETURNING sale_opens_at`,
      [concertId, saleOpensInSeconds],
    );

    await client.query('COMMIT');
    return {
      concertId,
      categoryIds,
      saleOpensAt: opens.rows[0].sale_opens_at.toISOString(),
      mode,
      users,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function isDatabaseInitialized(pool) {
  const exists = await pool.query("SELECT to_regclass('public.concerts') IS NOT NULL AS ok");
  if (!exists.rows[0].ok) return false;
  const count = await pool.query('SELECT count(*)::int AS n FROM concerts');
  return count.rows[0].n > 0;
}

module.exports = { resetDatabase, validateResetOptions, isDatabaseInitialized, ValidationError, CATEGORIES };

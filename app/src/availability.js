const CONCERT_SQL = `
  SELECT c.id, c.name, c.venue, c.starts_at, c.sale_opens_at,
         now() >= c.sale_opens_at AS sale_open, now() AS server_time
  FROM concerts c WHERE c.id = $1`;

const CATEGORIES_SQL = `
  SELECT id, name, price, quota, GREATEST(quota - sold, 0) AS remaining
  FROM ticket_categories WHERE concert_id = $1 ORDER BY id`;

function createAvailabilityService(pool, { cacheMs = 0 } = {}) {
  const cache = new Map();

  async function load(concertId) {
    const concert = await pool.query(CONCERT_SQL, [concertId]);
    if (concert.rowCount === 0) return null;
    const categories = await pool.query(CATEGORIES_SQL, [concertId]);
    const row = concert.rows[0];
    return {
      id: row.id,
      name: row.name,
      venue: row.venue,
      startsAt: row.starts_at.toISOString(),
      saleOpensAt: row.sale_opens_at.toISOString(),
      saleOpen: row.sale_open,
      serverTime: row.server_time.toISOString(),
      categories: categories.rows,
    };
  }

  return {
    async get(concertId) {
      if (cacheMs <= 0) return load(concertId);
      const hit = cache.get(concertId);
      if (hit && hit.expiresAt > Date.now()) return hit.value;
      const value = await load(concertId);
      cache.set(concertId, { value, expiresAt: Date.now() + cacheMs });
      return value;
    },
    clear() {
      cache.clear();
    },
  };
}

module.exports = { createAvailabilityService };

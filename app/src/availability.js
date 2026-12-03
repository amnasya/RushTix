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

  // Cache menyimpan PROMISE (single-flight): request yang datang saat data sedang dimuat menunggu muat yang sama,
  // bukan memicu query baru. Entri yang gagal dibuang; muat yang dimulai sebelum clear() tidak disimpan.
  return {
    get(concertId) {
      if (cacheMs <= 0) return load(concertId);
      const hit = cache.get(concertId);
      if (hit && (hit.pending || hit.expiresAt > Date.now())) return hit.promise;

      const entry = { pending: true, expiresAt: 0 };
      entry.promise = load(concertId).then(
        (value) => {
          if (cache.get(concertId) === entry) {
            entry.pending = false;
            entry.expiresAt = Date.now() + cacheMs;
          }
          return value;
        },
        (err) => {
          if (cache.get(concertId) === entry) cache.delete(concertId);
          throw err;
        },
      );
      cache.set(concertId, entry);
      return entry.promise;
    },
    clear() {
      cache.clear();
    },
  };
}

module.exports = { createAvailabilityService };

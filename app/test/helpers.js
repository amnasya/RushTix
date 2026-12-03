const { loadConfig } = require('../src/config');
const { createPool } = require('../src/db');
const { createApp } = require('../src/app');
const { createAvailabilityService } = require('../src/availability');
const { createMetrics } = require('../src/metrics');

async function testContext({ mode = 'safe', cacheMs = 0, adminEnabled = true } = {}) {
  const config = loadConfig({
    ...process.env,
    PURCHASE_MODE: mode,
    AVAILABILITY_CACHE_MS: String(cacheMs),
    ADMIN_ENABLED: adminEnabled ? 'true' : 'false',
  });
  const pool = createPool(config);
  const availability = createAvailabilityService(pool, { cacheMs: config.availabilityCacheMs });
  const metrics = createMetrics(pool);
  const app = createApp({ config, pool, availability, metrics });
  return {
    app,
    pool,
    config,
    close: () => pool.end(),
  };
}

module.exports = { testContext };

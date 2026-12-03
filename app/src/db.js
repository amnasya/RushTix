const { Pool } = require('pg');

function createPool(config) {
  return new Pool({ connectionString: config.databaseUrl, max: config.dbPoolSize });
}

function poolStats(pool) {
  return { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount };
}

module.exports = { createPool, poolStats };

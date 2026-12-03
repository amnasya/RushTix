const { loadConfig } = require('./config');
const { createPool } = require('./db');
const { createApp } = require('./app');

async function main() {
  const config = loadConfig();
  const pool = createPool(config);
  const app = createApp({ config, pool });

  const server = app.listen(config.port, () => {
    console.log(`RushTix berjalan di port ${config.port} (mode=${config.purchaseMode}, pool=${config.dbPoolSize}, cacheMs=${config.availabilityCacheMs})`);
  });

  const shutdown = () => {
    server.close(() => pool.end().finally(() => process.exit(0)));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

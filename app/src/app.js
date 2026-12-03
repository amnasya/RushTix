const express = require('express');

function createApp({ config, pool, availability, metrics } = {}) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', mode: config.purchaseMode });
    } catch (err) {
      res.status(503).json({ code: 'DB_UNAVAILABLE', message: 'Database tidak dapat dihubungi' });
    }
  });

  return app;
}

module.exports = { createApp };

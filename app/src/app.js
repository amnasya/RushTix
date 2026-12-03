const express = require('express');
const { resetDatabase, validateResetOptions } = require('./schema');

function sendError(res, status, code, message) {
  res.status(status).json({ code, message });
}

function createApp({ config, pool, availability, metrics } = {}) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', mode: config.purchaseMode });
    } catch (err) {
      sendError(res, 503, 'DB_UNAVAILABLE', 'Database tidak dapat dihubungi');
    }
  });

  app.get('/api/concerts/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!/^\d+$/.test(req.params.id) || !Number.isSafeInteger(id) || id < 1) {
      return sendError(res, 404, 'NOT_FOUND', 'Konser tidak ditemukan');
    }
    const data = await availability.get(id);
    if (!data) return sendError(res, 404, 'NOT_FOUND', 'Konser tidak ditemukan');
    res.json(data);
  });

  app.post('/api/admin/reset', async (req, res) => {
    if (!config.adminEnabled) {
      return sendError(res, 404, 'NOT_FOUND', 'Tidak ditemukan');
    }
    let options;
    try {
      options = validateResetOptions(req.body);
    } catch (err) {
      if (err.name === 'ValidationError') return sendError(res, 400, 'INVALID_REQUEST', err.message);
      throw err;
    }
    const result = await resetDatabase(pool, config.purchaseMode, options);
    availability?.clear();
    res.json(result);
  });

  return app;
}

module.exports = { createApp, sendError };

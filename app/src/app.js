const path = require('node:path');
const express = require('express');
const { resetDatabase, validateResetOptions } = require('./schema');
const { purchase, validateOrderRequest, MESSAGES } = require('./purchase');

function sendError(res, status, code, message) {
  res.status(status).json({ code, message });
}

function createApp({ config, pool, availability, metrics } = {}) {
  const app = express();
  if (metrics) {
    app.use(metrics.httpMiddleware);
    app.get('/metrics', async (req, res) => {
      res.set('Content-Type', metrics.registry.contentType);
      res.send(await metrics.registry.metrics());
    });
  }
  app.use(express.static(path.join(__dirname, '..', 'public')));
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

  app.post('/api/orders', async (req, res) => {
    const order = validateOrderRequest(req.body);
    if (!order) {
      metrics?.recordOrderResult('INVALID_REQUEST');
      return sendError(res, 400, 'INVALID_REQUEST', MESSAGES.INVALID_REQUEST);
    }
    const result = await purchase(pool, config.purchaseMode, order);
    metrics?.recordOrderResult(result.status === 201 ? 'CREATED' : result.body.code);
    res.status(result.status).json(result.body);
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

  // Error handler global: JSON rusak → 400, error lain → 500. Selalu berformat { code, message }.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      if (req.path === '/api/orders') metrics?.recordOrderResult('INVALID_REQUEST');
      return sendError(res, 400, 'INVALID_REQUEST', MESSAGES.INVALID_REQUEST);
    }
    if (req.path === '/api/orders') metrics?.recordOrderResult('INTERNAL_ERROR');
    console.error(err);
    sendError(res, 500, 'INTERNAL_ERROR', MESSAGES.INTERNAL_ERROR);
  });

  return app;
}

module.exports = { createApp, sendError };

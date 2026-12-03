const client = require('prom-client');
const { poolStats } = require('./db');

function createMetrics(pool) {
  const registry = new client.Registry();
  client.collectDefaultMetrics({ register: registry });

  const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Durasi request HTTP di sisi server',
    labelNames: ['method', 'route', 'status'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [registry],
  });

  new client.Gauge({
    name: 'rushtix_db_pool_connections',
    help: 'Koneksi pool PostgreSQL per state (waiting = request yang mengantre koneksi)',
    labelNames: ['state'],
    registers: [registry],
    collect() {
      const stats = poolStats(pool);
      this.set({ state: 'total' }, stats.total);
      this.set({ state: 'idle' }, stats.idle);
      this.set({ state: 'waiting' }, stats.waiting);
    },
  });

  const orderResults = new client.Counter({
    name: 'rushtix_order_results_total',
    help: 'Hasil POST /api/orders per kode',
    labelNames: ['code'],
    registers: [registry],
  });

  function httpMiddleware(req, res, next) {
    const end = httpDuration.startTimer();
    res.on('finish', () => {
      const route = req.route ? `${req.baseUrl}${req.route.path}` : 'unmatched';
      end({ method: req.method, route, status: String(res.statusCode) });
    });
    next();
  }

  return {
    registry,
    httpMiddleware,
    recordOrderResult(code) {
      orderResults.inc({ code });
    },
  };
}

module.exports = { createMetrics };

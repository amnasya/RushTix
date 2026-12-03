const PURCHASE_MODES = ['naive', 'safe'];

function intFromEnv(env, name, defaultValue) {
  const raw = env[name];
  if (raw === undefined || raw === '') return defaultValue;
  const value = Number(raw);
  if (!Number.isInteger(value)) {
    throw new Error(`${name} harus bilangan bulat, didapat "${raw}"`);
  }
  return value;
}

function loadConfig(env = process.env) {
  const purchaseMode = env.PURCHASE_MODE || 'safe';
  if (!PURCHASE_MODES.includes(purchaseMode)) {
    throw new Error(`PURCHASE_MODE harus salah satu dari ${PURCHASE_MODES.join('/')}, didapat "${purchaseMode}"`);
  }

  const dbPoolSize = intFromEnv(env, 'DB_POOL_SIZE', 10);
  if (dbPoolSize < 1) throw new Error('DB_POOL_SIZE minimal 1');

  const availabilityCacheMs = intFromEnv(env, 'AVAILABILITY_CACHE_MS', 0);
  if (availabilityCacheMs < 0) throw new Error('AVAILABILITY_CACHE_MS tidak boleh negatif');

  return {
    port: intFromEnv(env, 'PORT', 3000),
    databaseUrl: env.DATABASE_URL || 'postgres://rushtix:rushtix@localhost:5433/rushtix',
    purchaseMode,
    dbPoolSize,
    availabilityCacheMs,
    adminEnabled: env.ADMIN_ENABLED !== 'false',
  };
}

module.exports = { loadConfig, PURCHASE_MODES };

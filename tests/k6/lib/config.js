// Konfigurasi bersama untuk semua script k6.
export const BASE_URL = __ENV.BASE_URL || 'http://app:3000';
export const REQUEST_TIMEOUT = '10s';
export const RESULTS_DIR = __ENV.RESULTS_DIR || '/results/local';

export function envNum(name, defaultValue) {
  const raw = __ENV[name];
  if (raw === undefined || raw === '') return defaultValue;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`${name} harus angka, didapat "${raw}"`);
  return value;
}

export function envRequired(name) {
  const value = envNum(name, undefined);
  if (value === undefined) throw new Error(`Variabel ${name} wajib diisi (contoh: -K6Env @{${name}=300})`);
  return value;
}

export const MAX_VUS = envNum('MAX_VUS', 2000);

// SLO (lihat spec §7.1). 403 dan 409 bukan error (lihat actions.js).
export const SLO_THRESHOLDS = {
  'http_req_duration{endpoint:availability}': ['p(95)<500'],
  'http_req_duration{endpoint:order}': ['p(95)<1000'],
  http_req_failed: ['rate<0.01'],
};

// Little's Law: VU ≈ laju × waktu respons. Asumsi awal 50 ms, dikali 2 sebagai cadangan.
export function preAllocatedVUs(peakRate) {
  return Math.min(MAX_VUS, Math.max(10, Math.ceil(peakRate * 0.05 * 2)));
}

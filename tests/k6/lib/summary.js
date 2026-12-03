import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';
import { RESULTS_DIR } from './config.js';

// meta: { test, params, phases: [{ name, startSec, endSec }], plannedIterations: { availability, order },
//         spikeEndSec?, stairs?: [{ orderRate, availRate, startSec, endSec }] } — waktu relatif awal scenario.
export function makeHandleSummary(meta) {
  return function handleSummary(data) {
    return {
      stdout: textSummary(data, { indent: ' ', enableColors: true }),
      [`${RESULTS_DIR}/summary.json`]: JSON.stringify(data, null, 2),
      [`${RESULTS_DIR}/meta.json`]: JSON.stringify(meta, null, 2),
    };
  };
}

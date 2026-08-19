import cron from 'node-cron';
import { runRefresh } from './refresh.js';

// Weekly, Monday 03:00 UTC — infrequent enough to keep the review queue
// manageable, frequent enough to catch a source change within a few days.
// See the Live Refresh Roadmap for why this runs on a schedule instead of
// per-search: per-search would mean users wait on government servers, and
// any one source being slow or down would break that result.
const SCHEDULE = '0 3 * * 1';

export function startScheduler() {
  cron.schedule(SCHEDULE, () => {
    console.log('[scheduler] Running scheduled source refresh...');
    runRefresh()
      .then((results) => console.log(`[scheduler] Done: ${JSON.stringify(results)}`))
      .catch((err) => console.error('[scheduler] Refresh run failed:', err));
  });
  console.log('[scheduler] Weekly source refresh scheduled (Mondays 03:00 UTC).');
}

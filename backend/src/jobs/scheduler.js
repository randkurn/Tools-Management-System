import cron from 'node-cron';
import { runOverdueCheck } from '../services/overdueService.js';
import { processQueue } from '../services/emailService.js';
import { getSetting } from '../services/settingsService.js';
import { clock } from '../lib/clock.js';

let minuteCounter = 0;
let running = false;

async function tick() {
  if (running) return;
  running = true;
  try {
    minuteCounter += 1;
    const interval = (await getSetting('overdue_check_interval_min')) || 1;
    if (minuteCounter % interval === 0) {
      const r = await runOverdueCheck(clock.now());
      if (r.updated || r.expired) console.log(`[scheduler] overdue=${r.updated} pending_expired=${r.expired}`);
    }
    await processQueue();
  } catch (e) {
    console.error('[scheduler] gagal:', e.message);
  } finally {
    running = false;
  }
}

// Catch-up saat start (TC-OVD-06), lalu tiap menit (FR-19). Advisory lock mencegah eksekusi ganda.
export async function startScheduler() {
  try {
    const r = await runOverdueCheck(clock.now());
    console.log(`[scheduler] catch-up saat start: overdue=${r.updated} pending_expired=${r.expired}`);
    await processQueue();
  } catch (e) {
    console.error('[scheduler] catch-up gagal:', e.message);
  }
  return cron.schedule('* * * * *', tick, { name: 'tms-overdue' });
}

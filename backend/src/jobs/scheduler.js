import cron from 'node-cron';
import { runOverdueCheck } from '../services/overdueService.js';
import { processQueue } from '../services/emailService.js';
import { runPhotoMaintenance } from '../services/photoArchiveService.js';
import { notifyInApp } from '../services/notificationService.js';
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

async function photoTick() {
  try {
    const r = await runPhotoMaintenance();
    if (r.archives.length || r.purged.photos) console.log(`[foto] arsip baru=${r.archives.length} foto lama dihapus=${r.purged.photos}`);
  } catch (e) {
    if (e.code === 'CONFLICT') return;
    console.error('[foto] arsip gagal:', e.message);
    await notifyInApp(null, { type: 'system', title: 'Arsip foto gagal', message: 'Arsip bulanan belum tersimpan, jadi tidak ada foto lama yang dihapus. Periksa halaman Penyimpanan foto.', target_role: 'admin' }).catch(() => {});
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
  photoTick();
  cron.schedule('30 2 * * *', photoTick, { name: 'tms-foto', timezone: 'Asia/Jakarta' });
  return cron.schedule('* * * * *', tick, { name: 'tms-overdue' });
}

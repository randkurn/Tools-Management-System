import { wibInputToIso } from './format.js';

const HOUR = 3_600_000;
// Waktu (ms) -> nilai input datetime-local dalam WIB
export const toWibInput = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(0, 16);

export const defaultDue = (hours) => (hours % 24 === 0 ? { mode: 'duration', amount: String(hours / 24), unit: 'day', until: '' } : { mode: 'duration', amount: String(hours), unit: 'hour', until: '' });

export function fmtHours(h) {
  if (h % 24 === 0) return `${h / 24} hari`;
  return h > 24 ? `${Math.floor(h / 24)} hari ${h % 24} jam` : `${h} jam`;
}

// Pilihan di form -> { dueAt, body, error }. Server tetap memeriksa ulang.
export function computeDue(v, maxHours, now) {
  if (v.mode === 'duration') {
    const n = Number(v.amount);
    if (!v.amount || !Number.isInteger(n) || n < 1) return { error: 'Isi durasi dengan bilangan bulat, minimal 1' };
    const h = v.unit === 'day' ? n * 24 : n;
    if (h > maxHours) return { error: `Durasi maksimal ${fmtHours(maxHours)}` };
    return { dueAt: now + h * HOUR, body: { duration_hours: h } };
  }
  if (!v.until) return { error: 'Pilih tanggal dan jam batas kembali' };
  const iso = wibInputToIso(v.until);
  const t = new Date(iso).getTime();
  if (t <= now) return { error: 'Batas kembali harus setelah waktu sekarang' };
  if (t - now > maxHours * HOUR) return { error: `Batas kembali paling lama ${fmtHours(maxHours)} dari sekarang` };
  return { dueAt: t, body: { due_at: iso } };
}

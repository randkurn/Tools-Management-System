const TZ = 'Asia/Jakarta';
const dt = new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const dOnly = new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' });
const tOnly = new Intl.DateTimeFormat('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });

// Semua waktu tampil dalam WIB (NFR-13)
export const fmtDateTime = (v) => (v ? `${dt.format(new Date(v)).replace('pukul ', '')} WIB` : '–');
export const fmtDate = (v) => (v ? dOnly.format(new Date(v)) : '–');
export const fmtTime = (v) => (v ? tOnly.format(new Date(v)) : '–');

export function fmtDuration(mins) {
  if (!mins || mins < 1) return '0 mnt';
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d) return `${d} h ${h} j${m ? ` ${m} m` : ''}`;
  if (h) return `${h} j ${m} m`;
  return `${m} mnt`;
}

export function fmtDurationLong(mins) {
  if (!mins || mins < 1) return '0 menit';
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  return [d && `${d} hari`, h && `${h} jam`, m && `${m} menit`].filter(Boolean).join(' ');
}

// Nilai input datetime-local (WIB) -> ISO UTC
export function wibInputToIso(v) {
  if (!v) return undefined;
  return new Date(`${v}:00+07:00`).toISOString();
}
export function nowWibInput() {
  const d = new Date(Date.now() + 7 * 3_600_000);
  return d.toISOString().slice(0, 16);
}
export const wibDateToIsoStart = (v) => (v ? new Date(`${v}T00:00:00+07:00`).toISOString() : undefined);
export const wibDateToIsoEnd = (v) => (v ? new Date(`${v}T23:59:59+07:00`).toISOString() : undefined);

export function fmtBytes(n) {
  if (!n) return '0 KB';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i += 1; }
  return `${v.toLocaleString('id-ID', { maximumFractionDigits: v < 10 ? 1 : 0 })} ${units[i]}`;
}

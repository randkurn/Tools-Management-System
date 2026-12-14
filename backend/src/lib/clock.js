// Sumber waktu tunggal untuk logika bisnis. Test dapat memajukan jam (TC-OVD-*).
let offsetMs = 0;
let fixed = null;

export const clock = {
  now() {
    if (fixed) return new Date(fixed.getTime());
    return new Date(Date.now() + offsetMs);
  },
  set(date) {
    fixed = date ? new Date(date) : null;
  },
  advance(ms) {
    if (fixed) fixed = new Date(fixed.getTime() + ms);
    else offsetMs += ms;
  },
  reset() {
    fixed = null;
    offsetMs = 0;
  },
};

export const minutes = (n) => n * 60_000;
export const hours = (n) => n * 3_600_000;

export function overdueMinutes(dueAt, now = clock.now()) {
  if (!dueAt) return 0;
  const diff = now.getTime() - new Date(dueAt).getTime();
  return diff > 0 ? Math.floor(diff / 60_000) : 0;
}

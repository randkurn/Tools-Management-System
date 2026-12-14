import { describe, it, expect } from 'vitest';
import { overdueMinutes } from '../src/lib/clock.js';
import { newQrToken, parsePayload, payloadFor } from '../src/lib/qrToken.js';
import { sanitizeCell } from '../src/services/historyService.js';
import { formatDuration } from '../src/services/overdueService.js';
import { limitMessage, LIMIT_MESSAGE } from '../src/lib/errors.js';

describe('Unit: logika murni', () => {
  it('Hitung overdue: tepat due_at = 0, sesudahnya dibulatkan ke bawah per menit', () => {
    const due = new Date('2026-11-11T02:00:00Z');
    expect(overdueMinutes(due, new Date('2026-11-11T02:00:00Z'))).toBe(0);
    expect(overdueMinutes(due, new Date('2026-11-11T01:00:00Z'))).toBe(0);
    expect(overdueMinutes(due, new Date('2026-11-11T02:00:59Z'))).toBe(0);
    expect(overdueMinutes(due, new Date('2026-11-12T02:00:00Z'))).toBe(1440);
    expect(overdueMinutes(null)).toBe(0);
  });

  it('Token QR 128-bit acak, payload TMS1.<token>', () => {
    const a = newQrToken();
    const b = newQrToken();
    expect(a).not.toBe(b);
    expect(Buffer.from(a, 'base64url')).toHaveLength(16);
    expect(parsePayload(payloadFor(a))).toBe(a);
    expect(parsePayload(` ${payloadFor(a)}\n`)).toBe(a);
    for (const bad of ['TMS2.' + a, a, 'TMS1.short', 'TMS1.' + a + 'x', null, 42]) expect(parsePayload(bad)).toBeNull();
  });

  it('Sanitasi sel export', () => {
    expect(sanitizeCell('=1+1')).toBe("'=1+1");
    expect(sanitizeCell('+62')).toBe("'+62");
    expect(sanitizeCell('-5')).toBe("'-5");
    expect(sanitizeCell('@x')).toBe("'@x");
    expect(sanitizeCell('aman')).toBe('aman');
    expect(sanitizeCell(null)).toBe('');
  });

  it('Format durasi dan pesan kuota', () => {
    expect(formatDuration(1440)).toBe('1 hari 0 menit');
    expect(formatDuration(1530)).toBe('1 hari 1 jam 30 menit');
    expect(formatDuration(5)).toBe('5 menit');
    expect(limitMessage(5)).toBe(LIMIT_MESSAGE);
  });
});

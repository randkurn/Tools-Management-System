import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StatusBadge } from '../components/ui.jsx';
import { Scanner } from '../components/Scanner.jsx';
import { fmtDuration, fmtDurationLong, wibInputToIso, wibDateToIsoStart } from '../lib/format.js';
import { TOOL_STATUS } from '../lib/status.js';
import { computeDue, defaultDue } from '../lib/due.js';

describe('Status tool: warna selalu disertai ikon dan teks (Bab 7.5)', () => {
  it.each(Object.keys(TOOL_STATUS))('%s punya label dan ikon', (s) => {
    const { container } = render(<StatusBadge status={s} />);
    expect(container.textContent).toBe(TOOL_STATUS[s].label);
    expect(container.querySelector('svg')).not.toBeNull();
  });
  it('warna sesuai spesifikasi', () => {
    expect(TOOL_STATUS.available.color).toContain('available');
    expect(TOOL_STATUS.overdue.color).toContain('overdue');
  });
});

describe('Format waktu WIB dan durasi', () => {
  it('durasi overdue', () => {
    expect(fmtDuration(1440)).toBe('1 h 0 j');
    expect(fmtDuration(90)).toBe('1 j 30 m');
    expect(fmtDurationLong(1530)).toBe('1 hari 1 jam 30 menit');
  });
  it('input WIB dikonversi ke UTC', () => {
    expect(wibInputToIso('2026-11-12T09:00')).toBe('2026-11-12T02:00:00.000Z');
    expect(wibDateToIsoStart('2026-11-12')).toBe('2026-11-11T17:00:00.000Z');
  });
});

describe('Scanner input manual / USB keyboard-wedge', () => {
  it('Enter mengirim isi QR lalu mengosongkan input', () => {
    const onScan = vi.fn();
    render(<Scanner onScan={onScan} prompt="Scan QR user" />);
    const input = screen.getByPlaceholderText('Scan QR user');
    fireEvent.change(input, { target: { value: '  TMS1.AAAAAAAAAAAAAAAAAAAAAA ' } });
    fireEvent.submit(input.closest('form'));
    expect(onScan).toHaveBeenCalledWith('TMS1.AAAAAAAAAAAAAAAAAAAAAA');
    expect(input.value).toBe('');
  });
  it('tidak mengirim saat disabled', () => {
    const onScan = vi.fn();
    render(<Scanner onScan={onScan} prompt="Scan" disabled />);
    const input = screen.getByPlaceholderText('Scan');
    fireEvent.submit(input.closest('form'));
    expect(onScan).not.toHaveBeenCalled();
  });
});

describe('Batas kembali saat peminjaman', () => {
  const now = Date.parse('2026-12-17T02:00:00Z'); // 09:00 WIB
  it('durasi hari dan jam', () => {
    expect(defaultDue(24)).toMatchObject({ amount: '1', unit: 'day' });
    expect(defaultDue(12)).toMatchObject({ amount: '12', unit: 'hour' });
    expect(computeDue({ mode: 'duration', amount: '3', unit: 'day' }, 720, now)).toEqual({ dueAt: now + 72 * 3_600_000, body: { duration_hours: 72 } });
    expect(computeDue({ mode: 'duration', amount: '31', unit: 'day' }, 720, now).error).toMatch(/maksimal 30 hari/);
    expect(computeDue({ mode: 'duration', amount: '', unit: 'day' }, 720, now).error).toBeTruthy();
  });
  it('sampai waktu tertentu dibaca sebagai WIB', () => {
    expect(computeDue({ mode: 'until', until: '2026-12-18T16:30' }, 720, now).body).toEqual({ due_at: '2026-12-18T09:30:00.000Z' });
    expect(computeDue({ mode: 'until', until: '2026-12-17T08:59' }, 720, now).error).toMatch(/setelah waktu sekarang/);
    expect(computeDue({ mode: 'until', until: '2027-02-01T08:00' }, 720, now).error).toMatch(/paling lama/);
  });
});

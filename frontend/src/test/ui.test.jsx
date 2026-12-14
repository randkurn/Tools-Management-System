import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StatusBadge } from '../components/ui.jsx';
import { Scanner } from '../components/Scanner.jsx';
import { fmtDuration, fmtDurationLong, wibInputToIso, wibDateToIsoStart } from '../lib/format.js';
import { TOOL_STATUS } from '../lib/status.js';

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

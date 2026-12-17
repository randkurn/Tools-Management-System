import { computeDue, defaultDue, fmtHours, toWibInput } from '../lib/due.js';
import { fmtDateTime } from '../lib/format.js';
import { useNow } from '../hooks/useNow.js';
import { Field, Input, Select } from './ui.jsx';

export { defaultDue };

export function DueField({ value, onChange, maxHours }) {
  const now = Number(useNow(10_000));
  const set = (patch) => onChange({ ...value, ...patch });
  const r = computeDue(value, maxHours, now);
  const toUntil = () => set({ mode: 'until', until: value.until || toWibInput(r.dueAt || now + 24 * 3_600_000) });
  return (
    <fieldset className="flex flex-col gap-3 border border-line px-4 py-3">
      <legend className="px-1 text-[13px] font-medium text-ink-2">Batas kembali <span className="text-danger-ink">*</span></legend>
      <div className="flex flex-wrap gap-x-6">
        {[['duration', 'Pakai durasi', () => set({ mode: 'duration' })], ['until', 'Sampai tanggal dan jam', toUntil]].map(([m, l, go]) => (
          <label key={m} className="flex h-9 cursor-pointer items-center gap-2 text-sm">
            <input type="radio" name="due-mode" checked={value.mode === m} onChange={go} className="h-4 w-4 accent-[var(--color-accent)]" />{l}
          </label>
        ))}
      </div>
      {value.mode === 'duration' ? (
        <div className="flex max-w-xs gap-2">
          <Input type="number" min={1} step={1} inputMode="numeric" aria-label="Lama pinjam" value={value.amount} onChange={(e) => set({ amount: e.target.value })} className="tnum" />
          <Select aria-label="Satuan" value={value.unit} onChange={(e) => set({ unit: e.target.value })}><option value="hour">Jam</option><option value="day">Hari</option></Select>
        </div>
      ) : (
        <Field className="max-w-xs">
          <Input type="datetime-local" aria-label="Batas kembali (WIB)" value={value.until} min={toWibInput(now)} max={toWibInput(now + maxHours * 3_600_000)} onChange={(e) => set({ until: e.target.value })} />
        </Field>
      )}
      {r.error
        ? <p className="text-[13px] text-danger-ink" role="alert">{r.error}</p>
        : <p className="text-sm">Kembali paling lambat <span className="font-medium tnum">{fmtDateTime(r.dueAt)}</span></p>}
      <p className="text-[12px] text-ink-3">Paling lama {fmtHours(maxHours)}, diatur Admin di Settings.</p>
    </fieldset>
  );
}

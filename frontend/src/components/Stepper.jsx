import { Check } from 'lucide-react';
import { Ico } from './ui.jsx';

// Stepper langkah scan. state: done / current / todo / error
export function Stepper({ steps }) {
  return (
    <ol className="grid border border-line bg-card" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s, i) => (
        <li key={s.label} className={`relative flex min-h-16 items-center gap-3 px-3 sm:px-4 ${i ? 'border-l border-line' : ''} ${s.state === 'current' ? 'bg-accent-soft' : ''}`}>
          {s.state === 'current' && <span className="absolute inset-x-0 bottom-0 h-[3px] bg-accent" aria-hidden="true" />}
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center font-mono text-[13px] font-medium ${
            s.state === 'done' ? 'bg-st-available text-white' : s.state === 'error' ? 'bg-st-overdue text-white' : s.state === 'current' ? 'bg-accent text-white' : 'border border-line-strong text-ink-3'}`}>
            {s.state === 'done' ? <Ico as={Check} /> : i + 1}
          </span>
          <span className="min-w-0">
            <span className={`block text-[13px] sm:text-sm ${s.state === 'todo' ? 'text-ink-3' : 'text-ink font-medium'}`}>{s.label}</span>
            {s.detail && <span className="block truncate text-[12px] text-ink-3">{s.detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

// Kartu hasil validasi (hijau/merah)
export function ResultCard({ ok, title, children }) {
  return (
    <div className={`enter border-l-4 px-4 py-3 ${ok ? 'border-st-available bg-[#e7f4ec]' : 'border-st-overdue bg-danger-soft'}`} role={ok ? 'status' : 'alert'}>
      <p className={`text-[15px] font-medium ${ok ? 'text-ok-ink' : 'text-danger-ink'}`}>{title}</p>
      {children && <div className="mt-1 text-sm text-ink-2">{children}</div>}
    </div>
  );
}

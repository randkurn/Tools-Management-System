import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Loader2, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { TOOL_STATUS, TXN_STATUS } from '../lib/status.js';

export const iconProps = { size: 16, strokeWidth: 1.75, strokeLinecap: 'square', strokeLinejoin: 'miter', 'aria-hidden': true };
export const Ico = ({ as: C, size = 16, className = '' }) => <C {...iconProps} size={size} className={className} />;

const cx = (...a) => a.filter(Boolean).join(' ');

const BTN = {
  primary: 'bg-accent text-white hover:bg-accent-hover border border-accent',
  secondary: 'bg-card text-ink border border-line-strong hover:bg-raised',
  ghost: 'bg-transparent text-ink-2 border border-transparent hover:bg-raised hover:text-ink',
  danger: 'bg-danger text-white border border-danger hover:bg-danger-ink',
  'danger-outline': 'bg-card text-danger-ink border border-danger/50 hover:bg-danger-soft',
};

export function Button({ variant = 'secondary', size = 'md', icon, loading, className, children, ...rest }) {
  const h = size === 'lg' ? 'h-12 px-5 text-[15px]' : size === 'sm' ? 'h-9 px-3 text-[13px]' : 'h-11 px-4 text-sm';
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || loading}
      className={cx('inline-flex items-center justify-center gap-2 font-medium select-none whitespace-nowrap transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed active:translate-y-px', h, BTN[variant], className)}
    >
      {loading ? <Ico as={Loader2} className="animate-spin" /> : icon ? <Ico as={icon} /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, className, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest}
      className={cx('inline-flex h-11 w-11 items-center justify-center text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150', className)}>
      <Ico as={icon} size={18} />
    </button>
  );
}

export function Field({ label, hint, error, children, className, required }) {
  return (
    <label className={cx('flex flex-col gap-1.5', className)}>
      {label && <span className="text-[13px] font-medium text-ink-2">{label}{required && <span className="text-danger-ink"> *</span>}</span>}
      {children}
      {error ? <span className="text-[13px] text-danger-ink">{error}</span> : hint ? <span className="text-[12px] text-ink-3">{hint}</span> : null}
    </label>
  );
}

const INPUT = 'h-11 w-full border border-line-strong bg-card px-3 text-[15px] text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none disabled:bg-raised';
export const Input = ({ className, ...p }) => <input {...p} className={cx(INPUT, className)} />;
export const Textarea = ({ className, ...p }) => <textarea {...p} className={cx(INPUT, 'h-auto min-h-24 py-2.5', className)} />;
export const Select = ({ className, children, ...p }) => (
  <select {...p} className={cx(INPUT, 'pr-8 appearance-none bg-[length:12px] bg-[right_12px_center] bg-no-repeat', className)}
    style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2 4l4 4 4-4' fill='none' stroke='%23474c54' stroke-width='1.5'/%3E%3C/svg%3E\")" }}>
    {children}
  </select>
);

export function StatusBadge({ status, size = 'md' }) {
  const s = TOOL_STATUS[status] || TOOL_STATUS.lost;
  return (
    <span className={cx('inline-flex items-center gap-1.5 border-l-4 font-medium whitespace-nowrap', size === 'sm' ? 'h-6 pl-1.5 pr-2 text-[12px]' : 'h-7 pl-2 pr-2.5 text-[13px]')}
      style={{ borderColor: s.color, background: s.soft, color: s.ink }}>
      <Ico as={s.Icon} size={size === 'sm' ? 13 : 14} />
      {s.label}
    </span>
  );
}

export function TxnBadge({ status }) {
  const t = TXN_STATUS[status] || { label: status, tone: 'lost' };
  const s = TOOL_STATUS[t.tone];
  return (
    <span className="inline-flex h-6 items-center gap-1.5 border-l-4 pl-1.5 pr-2 text-[12px] font-medium whitespace-nowrap" style={{ borderColor: s.color, background: s.soft, color: s.ink }}>
      <Ico as={s.Icon} size={13} />
      {t.label}
    </span>
  );
}

// Signature: label aset ber-stempel dengan kode mono
export function AssetCode({ code, className }) {
  return <span className={cx('inline-block whitespace-nowrap border border-line-strong bg-card px-1.5 py-0.5 font-mono text-[12px] font-medium tracking-wide text-ink', className)}>{code}</span>;
}

export function Spinner({ label = 'Memuat' }) {
  return (
    <div className="flex items-center gap-2 py-10 justify-center text-ink-3 text-sm" role="status">
      <Ico as={Loader2} className="animate-spin" /> {label}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="border border-dashed border-line-strong px-6 py-12 text-center">
      <p className="text-[15px] font-medium text-ink">{title}</p>
      {children && <p className="mt-1 text-sm text-ink-3">{children}</p>}
    </div>
  );
}

export function Alert({ tone = 'info', title, children, action }) {
  const map = {
    info: ['bg-accent-soft border-accent', 'text-accent', Info],
    danger: ['bg-danger-soft border-danger', 'text-danger-ink', AlertTriangle],
    warn: ['bg-warn-soft border-st-borrowed', 'text-[#7a5a00]', AlertTriangle],
    ok: ['bg-[#e7f4ec] border-st-available', 'text-ok-ink', CheckCircle2],
  }[tone];
  return (
    <div className={cx('flex items-start gap-3 border-l-4 px-4 py-3', map[0])} role={tone === 'danger' ? 'alert' : 'status'}>
      <Ico as={map[2]} size={18} className={cx('mt-0.5 shrink-0', map[1])} />
      <div className="min-w-0 flex-1 text-sm text-ink">
        {title && <p className={cx('font-medium', map[1])}>{title}</p>}
        {children && <div className="mt-0.5 text-ink-2">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, sub, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
      <div className="min-w-0">
        <h1 className="text-[26px] leading-tight font-medium text-ink">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink-3">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, actions, children, className, pad = true }) {
  return (
    <section className={cx('border border-line bg-card', className)}>
      {title && (
        <header className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4">
          <h2 className="text-[15px] font-medium text-ink">{title}</h2>
          {actions}
        </header>
      )}
      <div className={pad ? 'p-4' : ''}>{children}</div>
    </section>
  );
}

export function Dl({ items }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,40%)_1fr] gap-x-4 gap-y-2 text-sm">
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-3">{k}</dt>
          <dd className="text-ink min-w-0 break-words">{v ?? '–'}</dd>
        </div>
      ))}
    </dl>
  );
}

function useEscape(open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
}

export function Dialog({ open, onClose, title, children, footer, width = 'max-w-lg' }) {
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-6" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className={cx('enter w-full bg-card border border-line-strong shadow-[0_12px_32px_rgba(0,0,0,0.16)] max-h-[92vh] flex flex-col', width)}>
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-line pl-5 pr-2">
          <h2 className="text-[17px] font-medium">{title}</h2>
          <IconButton icon={X} label="Tutup" onClick={onClose} />
        </header>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line bg-page px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, children, footer }) {
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" onMouseDown={onClose}>
      <aside role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : 'Detail'} onMouseDown={(e) => e.stopPropagation()}
        className="enter flex h-full w-full max-w-[560px] flex-col border-l border-line-strong bg-card">
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-line pl-5 pr-2">
          <div className="min-w-0 text-[17px] font-medium">{title}</div>
          <IconButton icon={X} label="Tutup" onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex shrink-0 flex-wrap gap-2 border-t border-line bg-page px-5 py-3">{footer}</footer>}
      </aside>
    </div>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return meta ? <p className="px-4 py-3 text-[13px] text-ink-3 tnum">{meta.total} data</p> : null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2">
      <p className="text-[13px] text-ink-3 tnum">Halaman {meta.page} dari {meta.pages} · {meta.total} data</p>
      <div className="flex">
        <IconButton icon={ChevronLeft} label="Halaman sebelumnya" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} className="disabled:opacity-30" />
        <IconButton icon={ChevronRight} label="Halaman berikutnya" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)} className="disabled:opacity-30" />
      </div>
    </div>
  );
}

export function Table({ head, children, className }) {
  return (
    <div className={cx('overflow-x-auto', className)}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-strong bg-raised text-left">
            {head.map((h, i) => (
              <th key={i} scope="col" className={cx('h-10 px-3 text-[13px] font-medium text-ink-2 whitespace-nowrap', typeof h === 'object' && h?.right && 'text-right')}>
                {typeof h === 'object' && h !== null && 'label' in h ? h.label : h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export const Tr = ({ children, onClick, active }) => (
  <tr onClick={onClick} className={cx('border-b border-line last:border-b-0', onClick && 'cursor-pointer hover:bg-page', active && 'bg-accent-soft')}>{children}</tr>
);
export const Td = ({ children, className, right }) => <td className={cx('h-12 px-3 align-middle', right && 'text-right tnum', className)}>{children}</td>;

// Toast
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const idRef = useRef(0);
  const push = useCallback((message, tone = 'ok') => {
    idRef.current += 1;
    const id = idRef.current;
    setItems((x) => [...x, { id, message, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), tone === 'danger' ? 7000 : 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('enter flex items-start gap-3 border border-line-strong border-l-4 bg-card px-4 py-3 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.12)]',
            t.tone === 'danger' ? 'border-l-danger' : t.tone === 'info' ? 'border-l-accent' : 'border-l-st-available')}>
            <Ico as={t.tone === 'danger' ? AlertTriangle : t.tone === 'info' ? Info : CheckCircle2} size={18}
              className={cx('mt-0.5 shrink-0', t.tone === 'danger' ? 'text-danger-ink' : t.tone === 'info' ? 'text-accent' : 'text-ok-ink')} />
            <span className="text-ink">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex border-b border-line overflow-x-auto overflow-y-hidden" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" type="button" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cx('h-11 px-4 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors duration-150',
            value === t.value ? 'border-accent text-ink font-medium' : 'border-transparent text-ink-3 hover:text-ink')}>
          {t.label}{t.count != null && <span className="ml-2 font-mono text-[12px] text-ink-3 tnum">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

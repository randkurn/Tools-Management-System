import { TOOL_STATUS } from '../lib/status.js';
import { fmtDateTime, fmtDuration } from '../lib/format.js';
import { Ico } from './ui.jsx';
import { PhotoThumb } from './Photo.jsx';

const liveOverdue = (t, now) => (t.status === 'overdue' && t.due_at ? Math.max(0, Math.floor((now - new Date(t.due_at)) / 60000)) : 0);

// Satu label aset: strip status di kiri, kode stempel, status ikon+teks
export function ToolTag({ tool, now, onClick }) {
  const s = TOOL_STATUS[tool.status] || TOOL_STATUS.lost;
  const om = liveOverdue(tool, now);
  const Comp = onClick ? 'button' : 'article';
  return (
    <Comp type={onClick ? 'button' : undefined} onClick={onClick}
      className="group relative flex min-h-[132px] w-full flex-col border border-line bg-card pl-5 pr-4 py-3.5 text-left transition-colors duration-150 hover:border-line-strong">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: s.color }} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <span className="border border-ink/70 px-1.5 py-px font-mono text-[12px] font-medium tracking-[0.04em] text-ink">{tool.tool_code}</span>
        <span className="inline-flex items-center gap-1 text-[12px] font-medium" style={{ color: s.ink }}>
          <Ico as={s.Icon} size={14} />{s.label}
        </span>
      </div>
      <div className="mt-2.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-medium leading-snug text-ink">{tool.name}</p>
          <p className="mt-0.5 text-[13px] text-ink-3">{[[tool.brand, tool.model].filter(Boolean).join(' '), tool.category].filter(Boolean).join(' · ')}</p>
        </div>
        {tool.photo_url && <PhotoThumb src={tool.photo_url} size="h-12 w-16" />}
      </div>
      {(tool.status === 'borrowed' || tool.status === 'overdue') && (
        <div className="mt-auto pt-3 text-[13px]">
          <p className="text-ink-2 truncate">{tool.borrower?.name ? <>{tool.borrower.name}{tool.borrower.department ? <span className="text-ink-3"> · {tool.borrower.department}</span> : null}</> : 'Sedang dipinjam'}</p>
          {tool.status === 'overdue'
            ? <p className="font-medium text-danger-ink tnum">Terlambat {fmtDuration(om)}</p>
            : <p className="text-ink-3 tnum">Kembali {fmtDateTime(tool.due_at)}</p>}
        </div>
      )}
      {tool.status === 'lost' && tool.borrower?.name && <p className="mt-auto pt-3 text-[13px] text-ink-3 truncate">Terakhir: {tool.borrower.name}</p>}
    </Comp>
  );
}

export function ToolTable({ tools, now }) {
  return (
    <div className="overflow-x-auto border border-line bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line-strong bg-raised text-left text-[13px] text-ink-2">
            <th className="h-10 px-3 font-medium">Kode</th><th className="px-3 font-medium">Tool</th><th className="px-3 font-medium">Kategori</th>
            <th className="px-3 font-medium">Status</th><th className="px-3 font-medium">Peminjam</th><th className="px-3 font-medium text-right">Batas / terlambat</th>
          </tr>
        </thead>
        <tbody>
          {tools.map((t) => {
            const s = TOOL_STATUS[t.status] || TOOL_STATUS.lost;
            return (
              <tr key={t.tool_code} className="border-b border-line last:border-0">
                <td className="h-11 px-3 font-mono text-[13px]" style={{ boxShadow: `inset 4px 0 0 ${s.color}` }}>{t.tool_code}</td>
                <td className="px-3">{t.name}<span className="text-ink-3"> {t.brand}</span></td>
                <td className="px-3 text-ink-2">{t.category}</td>
                <td className="px-3"><span className="inline-flex items-center gap-1 font-medium" style={{ color: s.ink }}><Ico as={s.Icon} size={14} />{s.label}</span></td>
                <td className="px-3 text-ink-2">{t.borrower?.name || '–'}</td>
                <td className={`px-3 text-right tnum ${t.status === 'overdue' ? 'text-danger-ink font-medium' : 'text-ink-3'}`}>
                  {t.status === 'overdue' ? fmtDuration(liveOverdue(t, now)) : t.due_at ? fmtDateTime(t.due_at) : '–'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export { liveOverdue };

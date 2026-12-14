import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, LayoutGrid, Rows3, AlarmClock, LogIn } from 'lucide-react';
import { get } from '../api/client.js';
import { useFetch, useDebounced } from '../hooks/useFetch.js';
import { useLive } from '../hooks/useLive.js';
import { useNow } from '../hooks/useNow.js';
import { TOOL_STATUS } from '../lib/status.js';
import { fmtDuration, fmtTime } from '../lib/format.js';
import { Brand } from '../components/Brand.jsx';
import { Ico, Input, Select, Spinner, Empty, Alert } from '../components/ui.jsx';
import { ToolTag, ToolTable, liveOverdue } from '../components/ToolBoard.jsx';

const STRIP = [
  { key: 'total', label: 'Total tool', status: '' },
  { key: 'available', label: 'Available', status: 'available' },
  { key: 'borrowed', label: 'Borrowed', status: 'borrowed' },
  { key: 'overdue', label: 'Overdue', status: 'overdue' },
  { key: 'pending', label: 'Pending', status: 'pending_authorization' },
  { key: 'lost', label: 'Lost', status: 'lost' },
  { key: 'maintenance', label: 'Maintenance', status: 'maintenance' },
];

function SummaryStrip({ summary, status, onStatus }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 border-l border-t border-line bg-card" role="group" aria-label="Ringkasan status, klik untuk memfilter">
      {STRIP.map((c) => {
        const s = TOOL_STATUS[c.status];
        const active = status === c.status;
        return (
          <button key={c.key} type="button" onClick={() => onStatus(active ? '' : c.status)} aria-pressed={active}
            className={`relative flex flex-col items-start border-b border-r border-line px-4 pb-3.5 pt-4 text-left transition-colors duration-150 ${active ? 'bg-raised' : 'hover:bg-page'}`}>
            <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: s ? s.color : 'var(--color-ink)' }} aria-hidden="true" />
            <span className="flex items-center gap-1.5 text-[13px] text-ink-2">{s && <Ico as={s.Icon} size={14} />}{c.label}</span>
            <span className={`mt-1.5 text-[30px] leading-none font-medium tnum ${c.key === 'overdue' && summary[c.key] ? 'text-danger-ink' : 'text-ink'}`}>{summary[c.key] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}

function OverduePanel({ items, now }) {
  if (!items.length) return null;
  return (
    <section className="border border-st-overdue/60 bg-card" aria-labelledby="overdue-title">
      <header className="flex items-center gap-2 bg-st-overdue px-4 py-2.5 text-white">
        <Ico as={AlarmClock} size={18} />
        <h2 id="overdue-title" className="text-[15px] font-medium">{items.length} tool melewati batas pengembalian</h2>
      </header>
      <ul className="divide-y divide-line">
        {items.map((t) => (
          <li key={t.tool_code} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="font-mono text-[12px] border border-ink/70 px-1.5 py-px">{t.tool_code}</span>
            <span className="min-w-0 flex-1 truncate">{t.name}{t.borrower?.name && <span className="text-ink-3"> · {t.borrower.name}</span>}</span>
            <span className="font-medium text-danger-ink tnum whitespace-nowrap">{fmtDuration(liveOverdue(t, now))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function HomePage({ embedded = false }) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [view, setView] = useState('grid');
  const dq = useDebounced(q);
  const now = useNow(30_000);
  const { data, loading, error, reload } = useFetch(() => get('/public/dashboard', { q: dq, category, status }), [dq, category, status]);
  const mode = useLive(() => reload(true));
  const [updatedAt, setUpdatedAt] = useState(null);
  useEffect(() => { if (data) setUpdatedAt(new Date()); }, [data]);

  const filters = (
    <div className="flex flex-col gap-2 sm:flex-row">
      <label className="relative flex-1 sm:max-w-sm">
        <span className="sr-only">Cari tool</span>
        <Ico as={Search} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kode, nama, brand" className="pl-9" />
      </label>
      <label className="sm:w-56">
        <span className="sr-only">Kategori</span>
        <Select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Semua kategori</option>
          {data?.categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </label>
    </div>
  );

  const body = (
    <div className="flex flex-col gap-6">
      {error && <Alert tone="danger" title="Data tidak dapat dimuat">{error.message}</Alert>}
      {data && <SummaryStrip summary={data.summary} status={status} onStatus={setStatus} />}
      {data && <OverduePanel items={data.overdue} now={now} />}
      <div className="flex flex-wrap items-end justify-between gap-3">
        {filters}
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-2 text-[12px] text-ink-3" title={mode === 'live' ? 'Terhubung lewat SSE' : 'SSE terputus, memuat ulang tiap 5 detik'}>
            <span className={`h-2 w-2 ${mode === 'live' ? 'bg-st-available' : 'bg-st-lost'}`} aria-hidden="true" />
            {mode === 'live' ? 'Langsung' : 'Polling 5 dtk'}{updatedAt && ` · ${fmtTime(updatedAt)}`}
          </span>
          <div className="flex border border-line-strong" role="group" aria-label="Tampilan">
            {[['grid', LayoutGrid, 'Grid'], ['table', Rows3, 'Tabel']].map(([v, I, l]) => (
              <button key={v} type="button" aria-pressed={view === v} aria-label={l} title={l} onClick={() => setView(v)}
                className={`flex h-11 w-11 items-center justify-center ${view === v ? 'bg-ink text-white' : 'bg-card text-ink-2 hover:bg-raised'}`}>
                <Ico as={I} />
              </button>
            ))}
          </div>
        </div>
      </div>
      {loading && !data ? <Spinner /> : data && data.tools.length === 0 ? (
        <Empty title="Tidak ada tool yang cocok">Ubah kata kunci, kategori, atau filter status.</Empty>
      ) : data && view === 'grid' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {data.tools.map((t) => <ToolTag key={t.tool_code} tool={t} now={now} />)}
        </div>
      ) : data ? <ToolTable tools={data.tools} now={now} /> : null}
    </div>
  );

  if (embedded) {
    return (
      <>
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
          <div>
            <h1 className="text-[26px] leading-tight font-medium">Status alat</h1>
            <p className="mt-1 text-sm text-ink-3">Tampilan yang sama dengan Home publik, diperbarui otomatis</p>
          </div>
          <div className="flex gap-2">
            <Link to="/management/borrow" className="inline-flex h-11 items-center gap-2 bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover">Pinjamkan tool</Link>
            <Link to="/management/return" className="inline-flex h-11 items-center gap-2 border border-line-strong bg-card px-4 text-sm font-medium hover:bg-raised">Terima pengembalian</Link>
          </div>
        </div>
        {body}
      </>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-card">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Brand />
          <Link to="/login" className="inline-flex h-11 items-center gap-2 border border-line-strong px-4 text-sm font-medium text-ink hover:bg-raised">
            <Ico as={LogIn} />Login staf
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="pb-6">
          <h1 className="text-[28px] leading-tight font-medium">Status alat di gudang</h1>
          <p className="mt-1.5 max-w-2xl text-[15px] text-ink-2">Cek alat yang tersedia, sedang dipinjam, atau terlambat dikembalikan. Untuk meminjam, bawa QR user Anda ke Tool Master.</p>
        </div>
        {body}
      </main>
    </div>
  );
}

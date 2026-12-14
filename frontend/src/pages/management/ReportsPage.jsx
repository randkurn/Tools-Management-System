import { useState } from 'react';
import { get } from '../../api/client.js';
import { useFetch } from '../../hooks/useFetch.js';
import { fmtDateTime, fmtDuration, wibDateToIsoEnd, wibDateToIsoStart } from '../../lib/format.js';
import { REPLACEMENT_STATUS } from '../../lib/status.js';
import { AssetCode, Field, Input, PageHeader, Panel, Spinner, Table, Td, Tr, TxnBadge } from '../../components/ui.jsx';

function Figure({ label, value, tone }) {
  return (
    <div className="border-b border-r border-line px-4 py-4">
      <p className="text-[13px] text-ink-2">{label}</p>
      <p className={`mt-1.5 text-[28px] leading-none font-medium tnum ${tone || ''}`}>{value}</p>
    </div>
  );
}

// Bar horizontal sederhana: satu warna, nilai tertinggi memakai aksen
function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="grid grid-cols-[minmax(120px,180px)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-ink-2">{r.label}</span>
          <span className="h-3 bg-raised"><span className="block h-3" style={{ width: `${(r.value / max) * 100}%`, background: i === 0 ? 'var(--color-accent)' : 'var(--color-ink-3)' }} /></span>
          <span className="font-mono text-[12px] tnum text-ink-2">{r.display ?? r.value}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ReportsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const range = { date_from: wibDateToIsoStart(from), date_to: wibDateToIsoEnd(to) };
  const ov = useFetch(() => get('/reports/overdue', range), [from, to]);
  const lost = useFetch(() => get('/reports/lost', range), [from, to]);
  return (
    <>
      <PageHeader title="Laporan overdue dan kehilangan" sub="Ringkasan untuk evaluasi dan tindak lanjut" actions={
        <div className="flex gap-2">
          <Field label="Dari"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Sampai"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>} />
      {(ov.loading || lost.loading) && !ov.data ? <Spinner /> : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 border-l border-t border-line bg-card md:grid-cols-5">
            <Figure label="Kasus terlambat" value={ov.data?.total ?? 0} />
            <Figure label="Masih terlambat" value={ov.data?.still_overdue ?? 0} tone={ov.data?.still_overdue ? 'text-danger-ink' : ''} />
            <Figure label="Rata-rata terlambat" value={fmtDuration(ov.data?.average_minutes ?? 0)} />
            <Figure label="Laporan hilang" value={lost.data?.total ?? 0} />
            <Figure label="Pengadaan selesai" value={lost.data?.by_replacement_status?.received ?? 0} />
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Panel title="Peminjam dengan total keterlambatan terbesar">
              {ov.data?.by_user?.length ? <Bars rows={ov.data.by_user.slice(0, 10).map((u) => ({ label: u.user_name, value: u.total_minutes, display: `${u.count}x · ${fmtDuration(u.total_minutes)}` }))} />
                : <p className="text-sm text-ink-3">Tidak ada keterlambatan pada periode ini.</p>}
            </Panel>
            <Panel title="Kehilangan per kategori">
              {lost.data?.total ? <Bars rows={Object.entries(lost.data.by_category).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v }))} />
                : <p className="text-sm text-ink-3">Tidak ada laporan kehilangan.</p>}
              {lost.data?.total > 0 && (
                <p className="mt-4 text-[13px] text-ink-3">Status pengadaan: {Object.entries(lost.data.by_replacement_status).map(([k, v]) => `${REPLACEMENT_STATUS[k] || k} ${v}`).join(' · ')}</p>
              )}
            </Panel>
          </div>
          <Panel title="Rincian keterlambatan" pad={false}>
            <Table head={['Tool', 'Peminjam', 'Status', 'Batas kembali', 'Dikembalikan', { label: 'Terlambat', right: true }]}>
              {(ov.data?.items || []).sort((a, b) => b.overdue_minutes - a.overdue_minutes).map((r) => (
                <Tr key={r.id}>
                  <Td><span className="flex items-center gap-2"><AssetCode code={r.tool_code} />{r.tool_name}</span></Td>
                  <Td>{r.user_name}</Td>
                  <Td><TxnBadge status={r.status} /></Td>
                  <Td className="tnum text-ink-2">{fmtDateTime(r.due_at)}</Td>
                  <Td className="tnum text-ink-2">{fmtDateTime(r.returned_at)}</Td>
                  <Td right className="font-medium text-danger-ink">{fmtDuration(r.overdue_minutes)}</Td>
                </Tr>
              ))}
            </Table>
          </Panel>
        </div>
      )}
    </>
  );
}

import { useEffect, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import { get, download } from '../api/client.js';
import { useFetch, useDebounced } from '../hooks/useFetch.js';
import { fmtDateTime, fmtDurationLong, fmtDuration, wibDateToIsoStart, wibDateToIsoEnd } from '../lib/format.js';
import { photoUrl } from '../lib/photo.js';
import { PhotoView } from '../components/Photo.jsx';
import { TXN_STATUS } from '../lib/status.js';
import { Alert, AssetCode, Button, Dl, Drawer, Empty, Field, Ico, Input, PageHeader, Pagination, Select, Spinner, Table, Td, Tr, TxnBadge, useToast } from '../components/ui.jsx';

const INIT = { date_from: '', date_to: '', user_id: '', tool_id: '', tm_id: '', status: '', q: '' };

function Detail({ id, onClose }) {
  const { data: h, loading } = useFetch(() => get(`/history/${id}`), [id]);
  return (
    <Drawer open onClose={onClose} title={h ? <span className="font-mono">{h.txn_code}</span> : 'Detail transaksi'}>
      {loading ? <Spinner /> : h && (
        <div className="flex flex-col gap-5">
          <TxnBadge status={h.status} />
          <Dl items={[
            ['Tool', <span key="t"><AssetCode code={h.tool_code} /> {h.tool_name}</span>],
            ['Kategori', h.category],
            ['Peminjam', `${h.user_name} (${h.user_code}) · ${h.department}`],
            ['Diotorisasi', h.authorized_by_name],
            ['Dibuat', fmtDateTime(h.created_at)],
            ['Dipinjam', fmtDateTime(h.borrowed_at)],
            ['Batas kembali', fmtDateTime(h.due_at)],
            ['Dikembalikan', fmtDateTime(h.returned_at)],
            ['Diterima', h.returned_to_name || '–'],
            ['Kondisi kembali', h.return_condition === 'damaged' ? 'Rusak' : h.return_condition === 'good' ? 'Baik' : '–'],
            ['Terlambat', h.overdue_minutes ? fmtDurationLong(h.overdue_minutes) : 'Tidak'],
            ['Catatan', h.notes || '–'],
          ]} />
          <div className="grid grid-cols-2 gap-4">
            <PhotoView title="Saat dipinjam" alt={`${h.tool_code} saat dipinjam`} src={photoUrl(h.borrow_photo_id)} empty={h.borrow_photo_archive ? `Ada di arsip ${h.borrow_photo_archive}` : 'Tidak ada foto'} />
            <PhotoView title="Saat dikembalikan" alt={`${h.tool_code} saat dikembalikan`} src={photoUrl(h.return_photo_id)} empty={h.return_photo_archive ? `Ada di arsip ${h.return_photo_archive}` : h.returned_at ? 'Tidak ada foto' : 'Belum dikembalikan'} />
          </div>
          {h.lost_report && <Alert tone="warn" title="Terkait laporan kehilangan">{h.lost_report.description}</Alert>}
          <p className="text-[12px] text-ink-3">Histori hanya dapat dibaca. Tidak ada peran yang dapat menghapus histori.</p>
        </div>
      )}
    </Drawer>
  );
}

export default function HistoryPage() {
  const toast = useToast();
  const [f, setF] = useState(INIT);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState('');
  const dq = useDebounced(f.q);
  const users = useFetch(() => get('/users', { limit: 100 }), []);
  const tools = useFetch(() => get('/tools', { limit: 100, include_inactive: 'true' }), []);
  const query = { ...f, q: dq, date_from: wibDateToIsoStart(f.date_from), date_to: wibDateToIsoEnd(f.date_to) };
  const key = JSON.stringify(query);
  useEffect(() => setPage(1), [key]);
  const { data, meta, loading, error } = useFetch(() => get('/history', { ...query, page, limit: 25 }), [key, page]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const doExport = async (format) => {
    setBusy(format);
    try { await download('/history/export', { ...query, format }); toast(`Export ${format.toUpperCase()} sesuai filter diunduh`); } catch (e) { toast(e.message, 'danger'); } finally { setBusy(''); }
  };
  const dirty = JSON.stringify(f) !== JSON.stringify(INIT);

  return (
    <>
      <PageHeader title="History" sub="Semua transaksi tersimpan permanen. Waktu dalam WIB."
        actions={<>
          <Button icon={Download} loading={busy === 'csv'} onClick={() => doExport('csv')}>Export CSV</Button>
          <Button icon={Download} loading={busy === 'xlsx'} onClick={() => doExport('xlsx')}>Export Excel</Button>
        </>} />
      <div className="border border-line bg-card">
        <div className="grid gap-3 border-b border-line p-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
          <Field label="Cari"><span className="relative">
            <Ico as={Search} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <Input value={f.q} onChange={set('q')} placeholder="Kode, tool, peminjam" className="pl-9" />
          </span></Field>
          <Field label="Dari tanggal"><Input type="date" value={f.date_from} onChange={set('date_from')} /></Field>
          <Field label="Sampai tanggal"><Input type="date" value={f.date_to} onChange={set('date_to')} /></Field>
          <Field label="Status"><Select value={f.status} onChange={set('status')}><option value="">Semua</option>{Object.entries(TXN_STATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}</Select></Field>
          <Field label="User"><Select value={f.user_id} onChange={set('user_id')}><option value="">Semua user</option>{users.data?.map((u) => <option key={u.id} value={u.id}>{u.user_code} {u.full_name}</option>)}</Select></Field>
          <Field label="Tool"><Select value={f.tool_id} onChange={set('tool_id')}><option value="">Semua tool</option>{tools.data?.map((t) => <option key={t.id} value={t.id}>{t.tool_code} {t.name}</option>)}</Select></Field>
          <TmFilter value={f.tm_id} onChange={set('tm_id')} />
        </div>
        {dirty && <div className="border-b border-line px-3 py-2"><Button size="sm" variant="ghost" icon={X} onClick={() => setF(INIT)}>Reset filter</Button></div>}
        {error && <div className="p-3"><Alert tone="danger" title="Gagal memuat">{error.message}</Alert></div>}
        {loading && !data ? <Spinner /> : data?.length === 0 ? <div className="p-4"><Empty title="Tidak ada transaksi yang cocok" /></div> : data && (
          <Table head={['Kode transaksi', 'Tool', 'Peminjam', 'Status', 'Dipinjam', 'Dikembalikan', { label: 'Terlambat', right: true }, 'TM']}>
            {data.map((h) => (
              <Tr key={h.id} onClick={() => setSelected(h.id)} active={selected === h.id}>
                <Td className="font-mono text-[13px] whitespace-nowrap">{h.txn_code}</Td>
                <Td><span className="flex items-center gap-2"><AssetCode code={h.tool_code} /><span className="truncate">{h.tool_name}</span></span></Td>
                <Td>{h.user_name}</Td>
                <Td><TxnBadge status={h.status} /></Td>
                <Td className="tnum text-ink-2 whitespace-nowrap">{fmtDateTime(h.borrowed_at)}</Td>
                <Td className="tnum text-ink-2 whitespace-nowrap">{fmtDateTime(h.returned_at)}</Td>
                <Td right className={h.overdue_minutes ? 'text-danger-ink font-medium' : 'text-ink-3'}>{h.overdue_minutes ? fmtDuration(h.overdue_minutes) : '–'}</Td>
                <Td className="text-ink-2">{h.authorized_by_name}</Td>
              </Tr>
            ))}
          </Table>
        )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
      {selected && <Detail id={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function TmFilter({ value, onChange }) {
  const { data } = useFetch(() => get('/staff/directory'), []);
  const tms = new Map((data || []).map((s) => [s.id, s.full_name]));
  return (
    <Field label="Tool Master">
      <Select value={value} onChange={onChange}>
        <option value="">Semua TM</option>
        {[...tms].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </Select>
    </Field>
  );
}

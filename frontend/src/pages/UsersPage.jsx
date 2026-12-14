import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, UserX, RefreshCw, UserCheck } from 'lucide-react';
import { get, post, put, del } from '../api/client.js';
import { useFetch, useDebounced } from '../hooks/useFetch.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { fmtDateTime, fmtDuration } from '../lib/format.js';
import { ACCOUNT_STATUS } from '../lib/status.js';
import {
  Alert, AssetCode, Button, Dialog, Dl, Drawer, Empty, Field, Ico, Input, PageHeader, Pagination, Select, Spinner,
  Table, Tabs, Td, Tr, TxnBadge, useToast,
} from '../components/ui.jsx';
import { QrImage } from '../components/QrImage.jsx';

const EMPTY = { full_name: '', email: '', phone: '', department: '', position: '' };

function Slots({ used, max, overdue }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex gap-0.5" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => (
          <span key={i} className={`h-3 w-3 ${i < used ? (i < overdue ? 'bg-st-overdue' : used >= max ? 'bg-ink' : 'bg-ink-2') : 'border border-line-strong'}`} />
        ))}
      </span>
      <span className="font-mono text-[12px] tnum text-ink-2">{used}/{max}</span>
    </span>
  );
}

function UserForm({ open, onClose, user, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setErr(null); setForm(user ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, user[k] ?? ''])) : EMPTY); }
  }, [open, user]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { data } = user ? await put(`/users/${user.id}`, form) : await post('/users', form);
      toast(user ? `${data.user_code} diperbarui` : `${data.user_code} terdaftar, QR user dibuat`);
      onSaved(data);
    } catch (e2) { setErr(e2); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={onClose} title={user ? `Edit ${user.user_code}` : 'Tambah user peminjam'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" type="submit" form="user-form" loading={busy}>Simpan</Button></>}>
      <form id="user-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {err && <div className="sm:col-span-2"><Alert tone="danger" title="Tidak tersimpan">{err.message}</Alert></div>}
        <Field label="Nama lengkap" required className="sm:col-span-2"><Input value={form.full_name} onChange={set('full_name')} maxLength={100} required /></Field>
        <Field label="Email" required><Input type="email" value={form.email} onChange={set('email')} maxLength={120} required /></Field>
        <Field label="Telepon"><Input type="tel" value={form.phone} onChange={set('phone')} maxLength={20} /></Field>
        <Field label="Departemen" required><Input value={form.department} onChange={set('department')} maxLength={80} required /></Field>
        <Field label="Jabatan"><Input value={form.position} onChange={set('position')} maxLength={80} /></Field>
      </form>
    </Dialog>
  );
}

function UserDetail({ id, onClose, onChanged }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('info');
  const [edit, setEdit] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [regen, setRegen] = useState('');
  const { data: u, loading, reload } = useFetch(() => get(`/users/${id}`), [id]);
  const hist = useFetch(() => (tab === 'history' ? get(`/users/${id}/history`, { limit: 50 }) : Promise.resolve(null)), [id, tab]);
  const refresh = () => { reload(true); onChanged(); };

  const deactivate = async () => {
    try { await del(`/users/${id}`); toast('User dinonaktifkan. Histori tetap tersimpan.'); setConfirmOff(false); refresh(); } catch (e) { toast(e.message, 'danger'); setConfirmOff(false); }
  };
  const activate = async () => {
    try { await put(`/users/${id}`, { account_status: 'active' }); toast('User diaktifkan kembali'); refresh(); } catch (e) { toast(e.message, 'danger'); }
  };
  const doRegen = async () => {
    try { await post(`/users/${id}/qr/regenerate`, { reason: regen }); toast('QR user baru dibuat. QR lama ditolak saat scan.'); setRegen(''); reload(true); } catch (e) { toast(e.message, 'danger'); }
  };

  return (
    <Drawer open onClose={onClose} title={u ? <span className="flex items-center gap-2"><AssetCode code={u.user_code} /><span className="truncate">{u.full_name}</span></span> : 'Detail user'}
      footer={u && (
        <>
          <Button size="sm" icon={Pencil} onClick={() => setEdit(true)}>Edit</Button>
          {isAdmin && u.account_status === 'active' && <Button size="sm" variant="danger-outline" icon={UserX} onClick={() => setConfirmOff(true)}>Nonaktifkan</Button>}
          {u.account_status !== 'active' && <Button size="sm" icon={UserCheck} onClick={activate}>Aktifkan</Button>}
        </>
      )}>
      {loading && !u ? <Spinner /> : u && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <Slots used={u.limit.used} max={u.limit.max} overdue={u.overdue_loans} />
            <span className={`text-sm ${u.account_status === 'active' ? 'text-ok-ink' : 'text-danger-ink'}`}>{ACCOUNT_STATUS[u.account_status]}</span>
          </div>
          {u.overdue_loans > 0 && <Alert tone="danger" title={`${u.overdue_loans} pinjaman terlambat`}>Minta peminjam segera mengembalikan alat.</Alert>}
          {!u.limit.allowed && u.account_status === 'active' && <Alert tone="warn" title="Kuota penuh">User sudah memakai {u.limit.max} slot. Pengembalian membebaskan slot.</Alert>}
          <Tabs value={tab} onChange={setTab} tabs={[{ value: 'info', label: 'Info' }, { value: 'qr', label: 'QR user' }, { value: 'history', label: 'Histori' }]} />
          {tab === 'info' && (
            <Dl items={[
              ['Email', u.email], ['Telepon', u.phone || '–'], ['Departemen', u.department], ['Jabatan', u.position || '–'],
              ['Pinjaman aktif', `${u.active_loans} dari ${u.limit.max}`], ['Terdaftar', fmtDateTime(u.registered_at)],
            ]} />
          )}
          {tab === 'qr' && (
            <div className="flex flex-col gap-4">
              <QrImage src={`/api/users/${u.id}/qr`} code={u.user_code} name={u.full_name} version={u.qr_generated_at} />
              <p className="text-[13px] text-ink-3">Cetak dan berikan ke peminjam. Kartu hilang: buat QR baru agar QR lama tidak berlaku.</p>
              <div className="flex gap-2">
                <Input value={regen} onChange={(e) => setRegen(e.target.value)} placeholder="Alasan regenerate" aria-label="Alasan regenerate" />
                <Button icon={RefreshCw} disabled={regen.trim().length < 3} onClick={doRegen}>Regenerate</Button>
              </div>
            </div>
          )}
          {tab === 'history' && (hist.loading ? <Spinner /> : hist.data?.length ? (
            <ul className="flex flex-col divide-y divide-line border border-line">
              {hist.data.map((h) => (
                <li key={h.id} className="flex flex-col gap-1 px-3 py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><AssetCode code={h.tool_code} />{h.tool_name}</span><TxnBadge status={h.status} /></div>
                  <p className="text-[13px] text-ink-3 tnum">{fmtDateTime(h.borrowed_at || h.created_at)}{h.returned_at ? ` → ${fmtDateTime(h.returned_at)}` : ''}{h.overdue_minutes ? ` · terlambat ${fmtDuration(h.overdue_minutes)}` : ''}</p>
                </li>
              ))}
            </ul>
          ) : <Empty title="Belum ada transaksi" />)}
        </div>
      )}
      <UserForm open={edit} onClose={() => setEdit(false)} user={u} onSaved={() => { setEdit(false); refresh(); }} />
      <Dialog open={confirmOff} onClose={() => setConfirmOff(false)} title={`Nonaktifkan ${u?.full_name}?`}
        footer={<><Button onClick={() => setConfirmOff(false)}>Batal</Button><Button variant="danger" icon={UserX} onClick={deactivate}>Nonaktifkan</Button></>}>
        <p className="text-sm text-ink-2">User nonaktif tidak dapat meminjam. Data dan histori tidak dihapus. Ditolak bila user masih punya pinjaman aktif.</p>
      </Dialog>
    </Drawer>
  );
}

export default function UsersPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState(false);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, status]);
  const { data, meta, loading, error, reload } = useFetch(() => get('/users', { q: dq, status, page, limit: 25 }), [dq, status, page]);
  return (
    <>
      <PageHeader title="User Database" sub="Peminjam terdaftar. Tidak punya akun login; diidentifikasi lewat QR user." actions={<Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Tambah user</Button>} />
      <div className="border border-line bg-card">
        <div className="flex flex-col gap-2 border-b border-line p-3 md:flex-row">
          <label className="relative md:w-80">
            <span className="sr-only">Cari</span>
            <Ico as={Search} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, kode, email, departemen" className="pl-9" />
          </label>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="md:w-48" aria-label="Status akun">
            <option value="">Semua status</option>
            {Object.entries(ACCOUNT_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </div>
        {error && <div className="p-3"><Alert tone="danger" title="Gagal memuat">{error.message}</Alert></div>}
        {loading && !data ? <Spinner /> : data?.length === 0 ? <div className="p-4"><Empty title="Tidak ada user" /></div> : data && (
          <Table head={['Kode', 'Nama', 'Departemen', 'Slot', 'Telat', 'Status']}>
            {data.map((u) => (
              <Tr key={u.id} onClick={() => setSelected(u.id)} active={selected === u.id}>
                <Td><AssetCode code={u.user_code} /></Td>
                <Td><span className="font-medium">{u.full_name}</span><span className="block text-[12px] text-ink-3">{u.email}</span></Td>
                <Td className="text-ink-2">{u.department}</Td>
                <Td><Slots used={u.active_loans} max={u.max_active_tools} overdue={u.overdue_loans} /></Td>
                <Td>{u.overdue_loans ? <span className="font-medium text-danger-ink tnum">{u.overdue_loans}</span> : <span className="text-ink-3">–</span>}</Td>
                <Td className={u.account_status === 'active' ? 'text-ink-2' : 'text-danger-ink'}>{ACCOUNT_STATUS[u.account_status]}</Td>
              </Tr>
            ))}
          </Table>
        )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
      {selected && <UserDetail id={selected} onClose={() => setSelected(null)} onChanged={() => reload(true)} />}
      <UserForm open={adding} onClose={() => setAdding(false)} onSaved={(u) => { setAdding(false); reload(true); setSelected(u.id); }} />
    </>
  );
}

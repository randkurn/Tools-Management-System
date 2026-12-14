import { useEffect, useState } from 'react';
import { Plus, Pencil, Power, LockOpen, RefreshCw } from 'lucide-react';
import { get, post, put, patch } from '../../api/client.js';
import { useFetch } from '../../hooks/useFetch.js';
import { useAuth } from '../../hooks/useAuth.jsx';
import { fmtDateTime } from '../../lib/format.js';
import { Alert, Button, Dialog, Field, Input, PageHeader, Select, Spinner, Table, Td, Tr, useToast } from '../../components/ui.jsx';
import { QrImage } from '../../components/QrImage.jsx';

const EMPTY = { username: '', full_name: '', email: '', password: '', role: 'TOOL_MASTER' };

function StaffForm({ staff, open, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setErr(null); setF(staff ? { ...EMPTY, ...staff, password: '' } : EMPTY); } }, [open, staff]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const body = { username: f.username, full_name: f.full_name, email: f.email, role: f.role };
      if (f.password) body.password = f.password;
      if (staff) await put(`/staff/${staff.id}`, body); else await post('/staff', { ...body, password: f.password });
      toast(staff ? 'Akun diperbarui' : 'Akun dibuat, QR Tool Master dibuat otomatis');
      onSaved();
    } catch (e2) { setErr(e2); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={onClose} title={staff ? `Edit ${staff.username}` : 'Tambah akun staf'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" type="submit" form="staff-form" loading={busy}>Simpan</Button></>}>
      <form id="staff-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {err && <div className="sm:col-span-2"><Alert tone="danger" title="Tidak tersimpan">{err.message}</Alert></div>}
        <Field label="Username" required><Input value={f.username} onChange={set('username')} autoComplete="off" required /></Field>
        <Field label="Peran" required><Select value={f.role} onChange={set('role')}><option value="TOOL_MASTER">Tool Master</option><option value="ADMIN">Admin</option></Select></Field>
        <Field label="Nama lengkap" required className="sm:col-span-2"><Input value={f.full_name} onChange={set('full_name')} required /></Field>
        <Field label="Email" required className="sm:col-span-2"><Input type="email" value={f.email} onChange={set('email')} required /></Field>
        <Field label={staff ? 'Password baru (kosongkan bila tidak diubah)' : 'Password'} required={!staff} hint="Minimal 10 karakter. Mengubah password mencabut sesi aktif." className="sm:col-span-2">
          <Input type="password" value={f.password} onChange={set('password')} autoComplete="new-password" minLength={10} />
        </Field>
      </form>
    </Dialog>
  );
}

export default function StaffPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, reload } = useFetch(() => get('/staff'), []);
  const [form, setForm] = useState({ open: false, staff: null });
  const [qr, setQr] = useState(null);
  const [reason, setReason] = useState('');
  const toggle = async (s) => {
    try { await patch(`/staff/${s.id}/active`, { is_active: !s.is_active }); toast(s.is_active ? `${s.username} dinonaktifkan, sesinya dicabut` : `${s.username} diaktifkan`); reload(true); } catch (e) { toast(e.message, 'danger'); }
  };
  const unlock = async (s) => {
    try { await put(`/staff/${s.id}`, { unlock: true }); toast(`Kunci ${s.username} dibuka`); reload(true); } catch (e) { toast(e.message, 'danger'); }
  };
  const regen = async () => {
    try { await post(`/staff/${qr.id}/qr/regenerate`, { reason }); toast('QR Tool Master baru dibuat'); setReason(''); setQr({ ...qr, v: Date.now() }); } catch (e) { toast(e.message, 'danger'); }
  };
  const now = Date.now();
  return (
    <>
      <PageHeader title="Akun staf" sub="Admin dan Tool Master. Peran selalu dibaca dari database." actions={<Button variant="primary" icon={Plus} onClick={() => setForm({ open: true, staff: null })}>Tambah akun</Button>} />
      <div className="border border-line bg-card">
        {loading ? <Spinner /> : (
          <Table head={['Username', 'Nama', 'Peran', 'Status', 'Login terakhir', '']}>
            {data?.map((s) => {
              const locked = s.locked_until && new Date(s.locked_until) > now;
              return (
                <Tr key={s.id}>
                  <Td className="font-mono text-[13px]">{s.username}</Td>
                  <Td><span className="font-medium">{s.full_name}</span><span className="block text-[12px] text-ink-3">{s.email}</span></Td>
                  <Td>{s.role === 'ADMIN' ? 'Admin' : 'Tool Master'}</Td>
                  <Td className={!s.is_active || locked ? 'text-danger-ink' : 'text-ok-ink'}>{!s.is_active ? 'Nonaktif' : locked ? 'Terkunci' : 'Aktif'}</Td>
                  <Td className="tnum text-ink-2">{fmtDateTime(s.last_login_at)}</Td>
                  <Td>
                    <div className="flex justify-end gap-1">
                      {locked && <Button size="sm" variant="ghost" icon={LockOpen} onClick={() => unlock(s)}>Buka kunci</Button>}
                      <Button size="sm" variant="ghost" onClick={() => setQr(s)}>QR</Button>
                      <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setForm({ open: true, staff: s })}>Edit</Button>
                      {s.id !== user.id && <Button size="sm" variant="ghost" icon={Power} onClick={() => toggle(s)}>{s.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Button>}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Table>
        )}
      </div>
      <StaffForm open={form.open} staff={form.staff} onClose={() => setForm({ open: false, staff: null })} onSaved={() => { setForm({ open: false, staff: null }); reload(true); }} />
      <Dialog open={!!qr} onClose={() => setQr(null)} title={`QR Tool Master ${qr?.username || ''}`}>
        {qr && (
          <div className="flex flex-col gap-4">
            <QrImage src={`/api/staff/${qr.id}/qr`} code={qr.username} name={qr.full_name} version={qr.v} />
            <div className="flex gap-2">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan regenerate" aria-label="Alasan regenerate" />
              <Button icon={RefreshCw} disabled={reason.trim().length < 3} onClick={regen}>Regenerate</Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}

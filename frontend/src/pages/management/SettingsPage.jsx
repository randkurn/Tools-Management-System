import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { get, put } from '../../api/client.js';
import { useFetch } from '../../hooks/useFetch.js';
import { fmtDateTime } from '../../lib/format.js';
import { Alert, Button, Field, Input, PageHeader, Panel, Select, Spinner, useToast } from '../../components/ui.jsx';

const GROUPS = [
  ['Peminjaman', ['borrow_duration_hours', 'max_borrow_hours', 'max_active_tools', 'pending_timeout_minutes', 'overdue_check_interval_min']],
  ['Foto', ['photo_retention_months']],
  ['Home publik', ['public_borrower_info']],
  ['Email', ['lost_email_recipient', 'email_overdue_enabled', 'overdue_email_recipient', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_from']],
  ['Keamanan login', ['login_max_attempts', 'login_lock_minutes']],
  ['Lainnya', ['whatsapp_enabled']],
];
const LABEL = {
  borrow_duration_hours: 'Durasi pinjam awal (jam)', max_borrow_hours: 'Durasi pinjam terlama (jam)', max_active_tools: 'Maksimal tool aktif per user', pending_timeout_minutes: 'Hold pending (menit)',
  photo_retention_months: 'Hapus foto lama setelah (bulan)', overdue_check_interval_min: 'Interval cek overdue (menit)', public_borrower_info: 'Info peminjam di Home publik',
  lost_email_recipient: 'Penerima email kehilangan', email_overdue_enabled: 'Email overdue', overdue_email_recipient: 'Penerima salinan email overdue',
  smtp_host: 'SMTP host', smtp_port: 'SMTP port', smtp_user: 'SMTP user', smtp_from: 'Alamat pengirim',
  login_max_attempts: 'Batas gagal login', login_lock_minutes: 'Lama kunci (menit)', whatsapp_enabled: 'Notifikasi WhatsApp',
};

export default function SettingsPage() {
  const toast = useToast();
  const { data, loading, reload } = useFetch(() => get('/settings'), []);
  const [vals, setVals] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => { if (data) setVals(Object.fromEntries(data.map((s) => [s.key, s.value]))); }, [data]);
  if (loading || !data) return <Spinner />;
  const byKey = Object.fromEntries(data.map((s) => [s.key, s]));
  const changed = Object.fromEntries(Object.entries(vals).filter(([k, v]) => byKey[k] && String(byKey[k].value) !== String(v)));

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const body = Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, byKey[k].value_type === 'int' ? Number(v) : v]));
      await put('/settings', body);
      toast(`${Object.keys(body).length} pengaturan disimpan dan dicatat di audit log`);
      reload(true);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  const input = (k) => {
    const s = byKey[k];
    if (!s) return null;
    const v = vals[k] ?? '';
    const on = (e) => setVals({ ...vals, [k]: e.target.value });
    let control;
    if (s.value_type === 'bool') {
      control = <Select value={String(v)} onChange={(e) => setVals({ ...vals, [k]: e.target.value === 'true' })}><option value="true">Aktif</option><option value="false">Nonaktif</option></Select>;
    } else if (k === 'public_borrower_info') {
      control = <Select value={v} onChange={on}><option value="none">Tidak ditampilkan</option><option value="name_only">Nama saja</option><option value="name_department">Nama dan departemen</option></Select>;
    } else {
      control = <Input type={s.value_type === 'int' ? 'number' : 'text'} value={v} onChange={on} className={s.value_type === 'int' ? 'tnum' : ''} />;
    }
    return (
      <Field key={k} label={LABEL[k] || k} hint={s.description}>
        {control}
      </Field>
    );
  };

  return (
    <>
      <PageHeader title="Settings" sub="Perubahan berlaku segera dan tercatat di audit log"
        actions={<Button variant="primary" icon={Save} loading={busy} disabled={!Object.keys(changed).length} onClick={save}>Simpan {Object.keys(changed).length || ''} perubahan</Button>} />
      <div className="flex flex-col gap-5">
        {err && <Alert tone="danger" title="Tidak tersimpan">{err.message}</Alert>}
        {!vals.lost_email_recipient && <Alert tone="warn" title="Penerima email kehilangan belum diisi">Email &ldquo;Tool Lost – Replacement Purchase Request&rdquo; akan gagal sampai alamat diisi.</Alert>}
        {GROUPS.map(([title, keys]) => (
          <Panel key={title} title={title}>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{keys.map(input)}</div>
          </Panel>
        ))}
        <p className="text-[12px] text-ink-3">Password SMTP hanya diatur lewat environment variable SMTP_PASS di server. Terakhir diubah: {fmtDateTime(data.reduce((a, s) => (s.updated_at > a ? s.updated_at : a), ''))}</p>
      </div>
    </>
  );
}

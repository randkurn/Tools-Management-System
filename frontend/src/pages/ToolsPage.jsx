import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, CircleSlash, RefreshCw, Wrench, Check, Tags } from 'lucide-react';
import { get, post, put, patch, del } from '../api/client.js';
import { useFetch, useDebounced } from '../hooks/useFetch.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { fmtDateTime, fmtDuration, nowWibInput, wibInputToIso } from '../lib/format.js';
import { CONDITION, TOOL_STATUS } from '../lib/status.js';
import {
  Alert, AssetCode, Button, Dialog, Dl, Drawer, Empty, Field, Ico, Input, PageHeader, Pagination, Select, Spinner,
  StatusBadge, Table, Tabs, Td, Textarea, Tr, TxnBadge, useToast,
} from '../components/ui.jsx';
import { PhotoInput, PhotoThumb, PhotoView } from '../components/Photo.jsx';
import { photoUrl } from '../lib/photo.js';
import { QrImage } from '../components/QrImage.jsx';

const EMPTY = { name: '', category_id: '', brand: '', model: '', serial_number: '', condition: 'good', description: '' };

function ToolForm({ open, onClose, tool, categories, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [photo, setPhoto] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setErr(null);
      setPhoto(null);
      setForm(tool ? { ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, tool[k] ?? ''])) } : EMPTY);
    }
  }, [open, tool]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const body = { ...form, category_id: Number(form.category_id), photo: photo || undefined };
      const { data } = tool ? await put(`/tools/${tool.id}`, body) : await post('/tools', body);
      toast(tool ? `${data.tool_code} diperbarui` : `${data.tool_code} ditambahkan, QR dibuat otomatis`);
      onSaved(data);
    } catch (e2) {
      setErr(e2);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onClose={onClose} title={tool ? `Edit ${tool.tool_code}` : 'Tambah tool'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" type="submit" form="tool-form" loading={busy}>Simpan</Button></>}>
      <form id="tool-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {err && <div className="sm:col-span-2"><Alert tone="danger" title="Tidak tersimpan">{err.message}</Alert></div>}
        <Field label="Nama tool" required className="sm:col-span-2"><Input value={form.name} onChange={set('name')} maxLength={120} required /></Field>
        <Field label="Kategori" required>
          <Select value={form.category_id} onChange={set('category_id')} required>
            <option value="">Pilih kategori</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Kondisi">
          <Select value={form.condition} onChange={set('condition')}>
            {Object.entries(CONDITION).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        <Field label="Brand"><Input value={form.brand} onChange={set('brand')} maxLength={80} /></Field>
        <Field label="Model"><Input value={form.model} onChange={set('model')} maxLength={80} /></Field>
        <Field label="Serial number" hint="Harus unik bila diisi" className="sm:col-span-2"><Input value={form.serial_number} onChange={set('serial_number')} maxLength={80} className="font-mono" /></Field>
        <div className="sm:col-span-2"><PhotoInput label="Foto barang" value={photo} onChange={setPhoto} current={photoUrl(tool?.photo_id)} required={!tool?.photo_id} hint="Tampil di Home publik dan saat peminjaman" /></div>
        <Field label="Deskripsi" className="sm:col-span-2"><Textarea value={form.description} onChange={set('description')} maxLength={2000} /></Field>
      </form>
    </Dialog>
  );
}

// Lost Tool Confirmation: dialog 2 langkah (Phase 3 Bab 7.4)
function LostDialog({ tool, open, onClose, onDone }) {
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [description, setDescription] = useState('');
  const [lostAt, setLostAt] = useState(nowWibInput());
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setStep(1); setDescription(''); setLostAt(nowWibInput()); setErr(null); } }, [open]);
  if (!tool) return null;
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const { data } = await post(`/tools/${tool.id}/mark-lost`, { description, lost_at: wibInputToIso(lostAt), confirm: true });
      const email = data.replacement_request.email_status;
      toast(`${tool.tool_code} ditandai Lost. Replacement Request dibuat, email ${email === 'sent' ? 'terkirim' : 'diantrekan untuk dikirim ulang'}.`, email === 'sent' ? 'ok' : 'info');
      onDone();
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onClose={onClose} title={step === 1 ? `Tandai ${tool.tool_code} sebagai Lost?` : 'Keterangan kejadian'}
      footer={step === 1 ? (
        <><Button onClick={onClose}>Batal</Button><Button variant="danger" onClick={() => setStep(2)}>Ya, lanjutkan</Button></>
      ) : (
        <><Button onClick={() => setStep(1)}>Kembali</Button><Button variant="danger" icon={CircleSlash} loading={busy} disabled={description.trim().length < 5} onClick={submit}>Kirim laporan</Button></>
      )}>
      {step === 1 ? (
        <div className="flex flex-col gap-4">
          <Alert tone="danger" title="Tindakan ini tercatat di audit log">
            Status tool menjadi Lost. Sistem membuat Lost Report, Replacement Request berstatus Pending, dan mengirim email
            &ldquo;Tool Lost – Replacement Purchase Request&rdquo; ke penerima yang diatur Admin.
          </Alert>
          <Dl items={[
            ['Tool', `${tool.tool_code} ${tool.name}`],
            ['Status saat ini', <StatusBadge key="s" status={tool.current_status} size="sm" />],
            ['Peminjam', tool.borrower_name ? `${tool.borrower_name} (${tool.borrower_code})` : 'Tidak sedang dipinjam'],
          ]} />
          {tool.borrower_name && <p className="text-sm text-ink-2">Slot peminjam tetap terpakai sampai Admin memutuskan dilepas atau ditahan.</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {err && <Alert tone="danger" title="Laporan gagal">{err.message}</Alert>}
          <Field label="Waktu hilang (WIB)"><Input type="datetime-local" value={lostAt} max={nowWibInput()} onChange={(e) => setLostAt(e.target.value)} /></Field>
          <Field label="Keterangan kejadian" required hint="Minimal 5 karakter. Lokasi terakhir, kronologi, upaya pencarian." error={description && description.trim().length < 5 ? 'Keterangan terlalu pendek' : null}>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} autoFocus />
          </Field>
        </div>
      )}
    </Dialog>
  );
}

function ToolDetail({ id, onClose, onChanged, categories }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('info');
  const [edit, setEdit] = useState(false);
  const [lost, setLost] = useState(false);
  const [regen, setRegen] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const { data: tool, loading, reload } = useFetch(() => get(`/tools/${id}`), [id]);
  const hist = useFetch(() => (tab === 'history' ? get(`/tools/${id}/history`, { limit: 50 }) : Promise.resolve(null)), [id, tab]);

  const refresh = () => { reload(true); onChanged(); };
  const setStatus = async (status) => {
    try {
      await patch(`/tools/${id}/status`, { status, reason: status === 'maintenance' ? 'Dipindah ke Maintenance' : 'Selesai diperbaiki/diperiksa' });
      toast(`Status diubah ke ${TOOL_STATUS[status].label}`);
      refresh();
    } catch (e) { toast(e.message, 'danger'); }
  };
  const doRegen = async () => {
    try {
      await post(`/tools/${id}/qr/regenerate`, { reason });
      toast('QR baru dibuat. QR lama tidak berlaku lagi.');
      setRegen(false);
      setReason('');
      reload(true);
    } catch (e) { toast(e.message, 'danger'); }
  };
  const doDelete = async () => {
    try {
      const r = await del(`/tools/${id}`);
      toast(r?.data?.mode === 'deactivated' ? 'Tool punya histori, sehingga dinonaktifkan' : 'Tool dihapus');
      setConfirmDel(false);
      onChanged();
      onClose();
    } catch (e) { toast(e.message, 'danger'); setConfirmDel(false); }
  };

  const busyStatus = tool && ['borrowed', 'overdue', 'pending_authorization'].includes(tool.current_status);
  return (
    <Drawer open onClose={onClose}
      title={tool ? <span className="flex items-center gap-2"><AssetCode code={tool.tool_code} /><span className="truncate">{tool.name}</span></span> : 'Detail tool'}
      footer={tool && tool.is_active && (
        <>
          <Button size="sm" icon={Pencil} onClick={() => setEdit(true)}>Edit</Button>
          {tool.current_status === 'available' && <Button size="sm" icon={Wrench} onClick={() => setStatus('maintenance')}>Maintenance</Button>}
          {tool.current_status === 'maintenance' && <Button size="sm" icon={Check} onClick={() => setStatus('available')}>Tandai Available</Button>}
          {tool.current_status === 'lost' && isAdmin && <Button size="sm" icon={Check} onClick={() => setStatus('available')}>Ditemukan, Available</Button>}
          {!['lost', 'pending_authorization'].includes(tool.current_status) && <Button size="sm" variant="danger-outline" icon={CircleSlash} onClick={() => setLost(true)}>Lost</Button>}
          {!busyStatus && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setConfirmDel(true)} className="ml-auto">Hapus</Button>}
        </>
      )}>
      {loading && !tool ? <Spinner /> : tool && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={tool.current_status} />
            {!tool.is_active && <span className="h-7 border border-line-strong px-2 text-[13px] leading-7 text-ink-3">Nonaktif</span>}
          </div>
          {tool.transaction_status === 'overdue' && <Alert tone="danger" title={`Terlambat ${fmtDuration(tool.overdue_minutes)}`}>Dipinjam {tool.borrower_name}, batas {fmtDateTime(tool.due_at)}</Alert>}
          <Tabs value={tab} onChange={setTab} tabs={[{ value: 'info', label: 'Info' }, { value: 'qr', label: 'QR' }, { value: 'history', label: 'Histori', count: tool.transaction_count }]} />
          {tab === 'info' && (<>
            <div className="grid grid-cols-2 gap-4">
              <PhotoView title="Foto barang" alt={`Foto barang ${tool.tool_code}`} src={photoUrl(tool.photo_id)} empty="Belum ada, tambah lewat Edit" />
              <PhotoView title="Kondisi terakhir" alt={`Kondisi terakhir ${tool.tool_code}`} src={photoUrl(tool.last_photo?.id)}
                caption={tool.last_photo && `${tool.last_photo.kind === 'borrow' ? 'Saat dipinjam' : tool.last_photo.return_condition === 'damaged' ? 'Dikembalikan rusak' : 'Dikembalikan baik'}, ${tool.last_photo.user_name}, ${fmtDateTime(tool.last_photo.created_at)}`} />
            </div>
            <Dl items={[
              ['Kategori', tool.category],
              ['Brand / model', [tool.brand, tool.model].filter(Boolean).join(' / ') || '–'],
              ['Serial number', tool.serial_number ? <span key="sn" className="font-mono">{tool.serial_number}</span> : '–'],
              ['Kondisi', CONDITION[tool.condition]],
              ['Peminjam aktif', tool.borrower_name ? `${tool.borrower_name} (${tool.borrower_code})` : '–'],
              tool.due_at && ['Batas kembali', fmtDateTime(tool.due_at)],
              ['Deskripsi', tool.description || '–'],
              ['Ditambahkan', fmtDateTime(tool.created_at)],
            ]} />
          </>)}
          {tab === 'qr' && (
            <div className="flex flex-col gap-4">
              <QrImage src={`/api/tools/${tool.id}/qr`} code={tool.tool_code} name={tool.name} version={tool.qr_generated_at} />
              <p className="text-[13px] text-ink-3">Dibuat {fmtDateTime(tool.qr_generated_at)}. Isi QR hanya token acak, tanpa data pribadi.</p>
              {!regen ? (
                <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setRegen(true)} className="self-start">Regenerate QR</Button>
              ) : (
                <div className="flex flex-col gap-2 border border-line p-3">
                  <Field label="Alasan regenerate" hint="QR lama langsung tidak berlaku"><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
                  <div className="flex gap-2"><Button size="sm" variant="primary" disabled={reason.trim().length < 3} onClick={doRegen}>Buat QR baru</Button><Button size="sm" onClick={() => setRegen(false)}>Batal</Button></div>
                </div>
              )}
            </div>
          )}
          {tab === 'history' && (hist.loading ? <Spinner /> : hist.data?.length ? (
            <ul className="flex flex-col divide-y divide-line border border-line">
              {hist.data.map((h) => (
                <li key={h.id} className="flex flex-col gap-1 px-3 py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2"><span className="font-mono text-[12px] text-ink-3">{h.txn_code}</span><TxnBadge status={h.status} /></div>
                  <p>{h.user_name} <span className="text-ink-3">({h.user_code})</span></p>
                  <p className="text-[13px] text-ink-3 tnum">{fmtDateTime(h.borrowed_at || h.created_at)}{h.returned_at ? ` → ${fmtDateTime(h.returned_at)}` : ''}{h.overdue_minutes ? ` · terlambat ${fmtDuration(h.overdue_minutes)}` : ''}</p>
                </li>
              ))}
            </ul>
          ) : <Empty title="Belum ada transaksi" />)}
        </div>
      )}
      <ToolForm open={edit} onClose={() => setEdit(false)} tool={tool} categories={categories} onSaved={() => { setEdit(false); refresh(); }} />
      <LostDialog open={lost} tool={tool} onClose={() => setLost(false)} onDone={() => { setLost(false); refresh(); }} />
      <Dialog open={confirmDel} onClose={() => setConfirmDel(false)} title={`Hapus ${tool?.tool_code}?`}
        footer={<><Button onClick={() => setConfirmDel(false)}>Batal</Button><Button variant="danger" icon={Trash2} onClick={doDelete}>Hapus</Button></>}>
        <p className="text-sm text-ink-2">Tool yang punya histori transaksi tidak dihapus, tetapi dinonaktifkan agar histori tetap utuh. Tool tanpa histori dihapus permanen.</p>
      </Dialog>
    </Drawer>
  );
}

function CategoryDialog({ open, onClose, categories, onSaved }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await post('/categories', { name });
      toast(`Kategori ${name} ditambahkan`);
      setName('');
      onSaved();
    } catch (e2) { toast(e2.message, 'danger'); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="Kategori tool">
      <ul className="mb-4 flex flex-col divide-y divide-line border border-line">
        {categories.map((c) => <li key={c.id} className="flex h-10 items-center justify-between px-3 text-sm">{c.name}<span className="text-[12px] text-ink-3">{c.description}</span></li>)}
      </ul>
      <form onSubmit={add} className="flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama kategori baru" maxLength={80} aria-label="Nama kategori baru" />
        <Button type="submit" variant="primary" icon={Plus} loading={busy} disabled={name.trim().length < 2}>Tambah</Button>
      </form>
    </Dialog>
  );
}

export default function ToolsPage() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [inactive, setInactive] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, category, status, inactive]);
  const cats = useFetch(() => get('/categories'), []);
  const { data, meta, loading, error, reload } = useFetch(
    () => get('/tools', { q: dq, category, status, page, limit: 25, include_inactive: inactive ? 'true' : undefined }), [dq, category, status, page, inactive]);

  const categories = (cats.data || []).filter((c) => c.is_active);
  return (
    <>
      <PageHeader title="Tool Database" sub="Satu baris = satu unit alat dengan QR unik" actions={<><Button icon={Tags} onClick={() => setCatOpen(true)}>Kategori</Button><Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Tambah tool</Button></>} />
      <div className="border border-line bg-card">
        <div className="flex flex-col gap-2 border-b border-line p-3 md:flex-row md:items-center">
          <label className="relative md:w-80">
            <span className="sr-only">Cari</span>
            <Ico as={Search} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kode, nama, serial" className="pl-9" />
          </label>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="md:w-48" aria-label="Kategori">
            <option value="">Semua kategori</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="md:w-48" aria-label="Status">
            <option value="">Semua status</option>
            {Object.entries(TOOL_STATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
          </Select>
          <label className="flex h-11 items-center gap-2 px-1 text-sm text-ink-2">
            <input type="checkbox" checked={inactive} onChange={(e) => setInactive(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />Tampilkan nonaktif
          </label>
        </div>
        {error && <div className="p-3"><Alert tone="danger" title="Gagal memuat">{error.message}</Alert></div>}
        {loading && !data ? <Spinner /> : data?.length === 0 ? <div className="p-4"><Empty title="Tidak ada tool">Tambah tool baru atau ubah filter.</Empty></div> : data && (
          <Table head={['Kode', 'Foto', 'Nama', 'Kategori', 'Brand / model', 'Status', 'Peminjam', { label: 'Batas / terlambat', right: true }]}>
            {data.map((t) => (
              <Tr key={t.id} onClick={() => setSelected(t.id)} active={selected === t.id}>
                <Td><AssetCode code={t.tool_code} /></Td>
                <Td><PhotoThumb src={photoUrl(t.photo_id)} /></Td>
                <Td className="font-medium">{t.name}{!t.is_active && <span className="ml-2 text-[12px] font-normal text-ink-3">nonaktif</span>}</Td>
                <Td className="text-ink-2">{t.category}</Td>
                <Td className="text-ink-2">{[t.brand, t.model].filter(Boolean).join(' ') || '–'}</Td>
                <Td><StatusBadge status={t.current_status} size="sm" /></Td>
                <Td className="text-ink-2">{t.borrower_name || '–'}</Td>
                <Td right className={t.transaction_status === 'overdue' ? 'font-medium text-danger-ink' : 'text-ink-3'}>
                  {t.transaction_status === 'overdue' ? fmtDuration(t.overdue_minutes) : t.due_at ? fmtDateTime(t.due_at) : '–'}
                </Td>
              </Tr>
            ))}
          </Table>
        )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
      {selected && <ToolDetail id={selected} onClose={() => setSelected(null)} onChanged={() => reload(true)} categories={categories} />}
      <ToolForm open={adding} onClose={() => setAdding(false)} categories={categories} onSaved={(t) => { setAdding(false); reload(true); setSelected(t.id); }} />
      <CategoryDialog open={catOpen} onClose={() => setCatOpen(false)} categories={cats.data || []} onSaved={() => cats.reload(true)} />
    </>
  );
}

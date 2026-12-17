import { useEffect, useState } from 'react';
import { ImageOff, Save, Search } from 'lucide-react';
import { get, put } from '../api/client.js';
import { useDebounced, useFetch } from '../hooks/useFetch.js';
import { fmtDateTime } from '../lib/format.js';
import { photoUrl } from '../lib/photo.js';
import { TOOL_STATUS } from '../lib/status.js';
import { PhotoInput, PhotoView } from '../components/Photo.jsx';
import { Alert, AssetCode, Button, Dialog, Empty, Ico, Input, PageHeader, Pagination, Select, Spinner, StatusBadge, Tabs, useToast } from '../components/ui.jsx';

function PhotoCard({ tool, view, onOpen }) {
  const id = view === 'last' ? tool.last_photo_id : tool.photo_id;
  const s = TOOL_STATUS[tool.current_status] || TOOL_STATUS.lost;
  return (
    <button type="button" onClick={onOpen} className="flex flex-col border border-line bg-card text-left transition-colors duration-150 hover:border-line-strong">
      {id
        ? <img src={photoUrl(id)} alt={`${view === 'last' ? 'Kondisi terakhir' : 'Foto barang'} ${tool.tool_code}`} loading="lazy" className="aspect-[4/3] w-full bg-sunken object-cover" />
        : <span className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-raised text-[13px] text-ink-3"><Ico as={ImageOff} size={20} />Belum ada foto</span>}
      <span className="flex w-full flex-col gap-1.5 border-t-4 px-3 py-2.5" style={{ borderColor: s.color }}>
        <span className="flex items-center justify-between gap-2">
          <AssetCode code={tool.tool_code} />
          <span className="inline-flex items-center gap-1 text-[12px] font-medium" style={{ color: s.ink }}><Ico as={s.Icon} size={13} />{s.label}</span>
        </span>
        <span className="truncate text-sm font-medium text-ink">{tool.name}</span>
      </span>
    </button>
  );
}

function PhotoDialog({ id, onClose, onSaved }) {
  const toast = useToast();
  const { data: t, loading, reload } = useFetch(() => get(`/tools/${id}`), [id]);
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await put(`/tools/${id}`, { photo });
      toast(`Foto ${t.tool_code} disimpan`);
      setPhoto(null);
      reload(true);
      onSaved();
    } catch (e) { toast(e.message, 'danger'); } finally { setBusy(false); }
  };
  return (
    <Dialog open onClose={onClose} title={t ? `${t.tool_code} ${t.name}` : 'Foto tool'} width="max-w-3xl"
      footer={photo && <><Button onClick={() => setPhoto(null)}>Batal</Button><Button variant="primary" icon={Save} loading={busy} onClick={save}>Simpan foto barang</Button></>}>
      {loading && !t ? <Spinner /> : t && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-3"><StatusBadge status={t.current_status} size="sm" />{t.category}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <PhotoView title="Foto barang" alt={`Foto barang ${t.tool_code}`} src={photoUrl(t.photo_id)} />
            <PhotoView title="Kondisi terakhir" alt={`Kondisi terakhir ${t.tool_code}`} src={photoUrl(t.last_photo?.id)} empty="Belum pernah dipinjam"
              caption={t.last_photo && `${t.last_photo.kind === 'borrow' ? 'Saat dipinjam' : t.last_photo.return_condition === 'damaged' ? 'Dikembalikan rusak' : 'Dikembalikan baik'}, ${t.last_photo.user_name}, ${fmtDateTime(t.last_photo.created_at)}`} />
          </div>
          {t.is_active && <PhotoInput label={t.photo_id ? 'Ganti foto barang' : 'Tambah foto barang'} value={photo} onChange={setPhoto} required={false} />}
        </div>
      )}
    </Dialog>
  );
}

export default function GalleryPage() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [view, setView] = useState('tool');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, category, view]);
  const cats = useFetch(() => get('/categories'), []);
  const { data, meta, loading, error, reload } = useFetch(
    () => get('/tools', { q: dq, category, page, limit: 24, photo: view === 'missing' ? 'missing' : undefined }), [dq, category, page, view]);
  return (
    <>
      <PageHeader title="Galeri foto" sub="Foto semua alat. Klik untuk melihat lebih besar atau mengganti foto barang." />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <Tabs value={view} onChange={setView} tabs={[{ value: 'tool', label: 'Foto barang' }, { value: 'last', label: 'Kondisi terakhir' }, { value: 'missing', label: 'Belum ada foto' }]} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative sm:w-64">
              <span className="sr-only">Cari</span>
              <Ico as={Search} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kode atau nama" className="pl-9" />
            </label>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-48" aria-label="Kategori">
              <option value="">Semua kategori</option>
              {(cats.data || []).filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
        </div>
        {error && <Alert tone="danger" title="Gagal memuat">{error.message}</Alert>}
        {loading && !data ? <Spinner /> : data?.length === 0
          ? <Empty title={view === 'missing' && !dq && !category ? 'Semua tool sudah punya foto barang' : 'Tidak ada tool yang cocok'} />
          : data && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
              {data.map((t) => <PhotoCard key={t.id} tool={t} view={view} onOpen={() => setSelected(t.id)} />)}
            </div>
          )}
        <div className="border border-line bg-card"><Pagination meta={meta} onPage={setPage} /></div>
      </div>
      {selected && <PhotoDialog key={selected} id={selected} onClose={() => setSelected(null)} onSaved={() => reload(true)} />}
    </>
  );
}

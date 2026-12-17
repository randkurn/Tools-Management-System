import { useState } from 'react';
import { Download, Play, Trash2 } from 'lucide-react';
import { del, get, post } from '../../api/client.js';
import { useFetch } from '../../hooks/useFetch.js';
import { fmtBytes, fmtDateTime } from '../../lib/format.js';
import { Alert, Button, Dialog, Dl, Empty, PageHeader, Panel, Spinner, Table, Td, Tr, useToast } from '../../components/ui.jsx';

const KIND = { tool: 'Foto barang', borrow: 'Saat dipinjam', return: 'Saat dikembalikan' };

export default function PhotoStoragePage() {
  const toast = useToast();
  const { data: s, loading, error, reload } = useFetch(() => get('/photo-storage'), []);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState(null);

  const run = async () => {
    setBusy(true);
    try {
      const { data } = await post('/photo-storage/run');
      toast(data.archives.length || data.purged.photos
        ? `${data.archives.length} arsip dibuat, ${data.purged.photos} foto lama dihapus (${fmtBytes(data.purged.bytes)})`
        : 'Tidak ada yang perlu diarsipkan atau dihapus', 'ok');
    } catch (e) { toast(e.message, 'danger'); } finally { setBusy(false); reload(true); }
  };
  const remove = async () => {
    try {
      await del(`/photo-storage/archives/${target}`);
      toast(`${target} dihapus dari server`);
    } catch (e) { toast(e.message, 'danger'); } finally { setTarget(null); reload(true); }
  };

  if (error && !s) return <Alert tone="danger" title="Gagal memuat">{error.message}</Alert>;
  if (loading && !s) return <Spinner />;
  const photoBytes = Object.values(s.kinds).reduce((a, k) => a + k.bytes, 0);
  const archiveBytes = s.archives.reduce((a, x) => a + x.size, 0);
  return (
    <>
      <PageHeader title="Penyimpanan foto" sub="Foto diarsipkan per bulan, lalu yang lama dihapus dari server"
        actions={<Button icon={Play} loading={busy} onClick={run}>Jalankan sekarang</Button>} />
      <div className="flex flex-col gap-5">
        {s.last_run?.error && <Alert tone="danger" title="Arsip terakhir gagal">{s.last_run.error}. Foto lama tidak dihapus sampai arsip berhasil dibuat.</Alert>}
        {!s.archive_custom && s.archives.length > 0 && (
          <Alert tone="warn" title="Arsip masih tersimpan di server ini">
            Unduh ZIP di bawah, simpan ke Google Drive, lalu hapus dari server untuk mengosongkan ruang.
          </Alert>
        )}
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Ruang yang dipakai">
            <Dl items={[
              ...Object.entries(KIND).map(([k, l]) => [l, `${s.kinds[k].count} foto, ${fmtBytes(s.kinds[k].bytes)}`]),
              ['Total foto', <span key="t" className="font-medium">{fmtBytes(photoBytes)}</span>],
              ['Arsip ZIP', fmtBytes(archiveBytes)],
              s.disk && ['Sisa disk server', `${fmtBytes(s.disk.free)} dari ${fmtBytes(s.disk.total)}`],
            ]} />
          </Panel>
          <Panel title="Aturan">
            <Dl items={[
              ['Arsip', 'Satu ZIP per bulan, dibuat setelah bulan berakhir'],
              ['Hapus foto lama', s.retention_months ? `Setelah ${s.retention_months} bulan, dan sudah diarsipkan` : 'Nonaktif'],
              ['Siap dihapus', `${s.expired.count} foto, ${fmtBytes(s.expired.bytes)}`],
              ['Tidak dihapus', 'Foto barang, kondisi terakhir tiap alat, dan foto pinjaman yang masih aktif'],
              ['Jadwal', 'Tiap hari pukul 02.30 WIB dan saat server menyala'],
              ['Terakhir jalan', s.last_run ? fmtDateTime(s.last_run.at) : 'Belum sejak server menyala'],
              ['Folder arsip', <span key="d" className="break-all font-mono text-[12px]">{s.archive_dir}</span>],
            ]} />
          </Panel>
        </div>
        <Panel title="Arsip bulanan" pad={false}>
          {s.archives.length === 0 ? <div className="p-4"><Empty title="Belum ada arsip">Arsip pertama dibuat setelah bulan ini berakhir.</Empty></div> : (
            <Table head={['File', { label: 'Foto', right: true }, { label: 'Ukuran', right: true }, 'Di server', { label: '', right: true }]}>
              {s.archives.map((a) => (
                <Tr key={a.name}>
                  <Td className="whitespace-nowrap font-mono text-[13px]">{a.name}</Td>
                  <Td right>{a.photos}</Td>
                  <Td right>{fmtBytes(a.size)}</Td>
                  <Td className="text-ink-2">{a.purged === 0 ? 'Foto asli masih ada' : `${a.purged} foto asli sudah dihapus`}</Td>
                  <Td right>
                    <span className="inline-flex gap-2">
                      <a href={`/api/photo-storage/archives/${a.name}`} download className="inline-flex h-9 items-center gap-2 whitespace-nowrap border border-line-strong bg-card px-3 text-[13px] font-medium hover:bg-raised"><Download size={16} strokeWidth={1.75} aria-hidden="true" />Unduh</a>
                      {!s.archive_custom && <Button size="sm" variant="danger-outline" icon={Trash2} onClick={() => setTarget(a.name)}>Hapus</Button>}
                    </span>
                  </Td>
                </Tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>
      <Dialog open={!!target} onClose={() => setTarget(null)} title="Hapus arsip dari server?"
        footer={<><Button onClick={() => setTarget(null)}>Batal</Button><Button variant="danger" icon={Trash2} onClick={remove}>Hapus arsip</Button></>}>
        <p className="text-sm text-ink-2"><span className="font-mono">{target}</span> akan dihapus permanen. Pastikan Anda sudah mengunduh dan menyimpannya di tempat lain, karena foto yang asli bisa saja sudah dihapus.</p>
      </Dialog>
    </>
  );
}

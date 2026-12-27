import { useState } from 'react';
import { Mail, MessageCircle, RefreshCw, Phone } from 'lucide-react';
import { get, post } from '../../api/client.js';
import { useFetch } from '../../hooks/useFetch.js';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useNow } from '../../hooks/useNow.js';
import { useLive } from '../../hooks/useLive.js';
import { fmtDateTime, fmtDurationLong } from '../../lib/format.js';
import { AssetCode, Button, Dialog, Empty, Ico, PageHeader, Pagination, Spinner, Table, Td, Tr, useToast } from '../../components/ui.jsx';

export default function OverduePage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const now = useNow(30_000);
  const { data, meta, loading, reload } = useFetch(() => get('/overdue', { page, limit: 50 }), [page]);
  useLive(() => reload(true));
  const [busy, setBusy] = useState(null);

  const [wa, setWa] = useState(null);

  const remindWa = async (id) => {
    try { const { data: r } = await post(`/overdue/${id}/whatsapp`); setWa(r); } catch (e) { toast(e.message, 'danger'); }
  };
  const resend = async (id) => {
    setBusy(id);
    try { await post(`/overdue/${id}/resend-email`); toast('Email pengingat diantrekan'); } catch (e) { toast(e.message, 'danger'); } finally { setBusy(null); }
  };
  const check = async () => {
    try { const { data: r } = await post('/overdue/check'); toast(`Pemeriksaan selesai: ${r.updated} transaksi baru overdue`); reload(true); } catch (e) { toast(e.message, 'danger'); }
  };
  const live = (d) => Math.max(0, Math.floor((now - new Date(d)) / 60000));

  return (
    <>
      <PageHeader title="Overdue monitor" sub="Diperiksa otomatis tiap menit oleh scheduler, tanpa perlu membuka web"
        actions={isAdmin && <Button icon={RefreshCw} onClick={check}>Periksa sekarang</Button>} />
      {data?.length > 0 && (
        <div className="mb-5 flex items-center gap-3 bg-st-overdue px-4 py-3 text-white">
          <span className="text-[28px] leading-none font-medium tnum">{meta?.total}</span>
          <span className="text-[15px]">tool melewati batas pengembalian</span>
        </div>
      )}
      <div className="border border-line bg-card">
        {loading && !data ? <Spinner /> : !data?.length ? <div className="p-4"><Empty title="Tidak ada tool terlambat">Semua pinjaman masih dalam batas waktu.</Empty></div> : (
          <Table head={['Tool', 'Peminjam', 'Kontak', 'Batas kembali', { label: 'Terlambat', right: true }, '']}>
            {data.map((o) => (
              <Tr key={o.id}>
                <Td><span className="flex items-center gap-2"><AssetCode code={o.tool_code} />{o.tool_name}</span></Td>
                <Td><span className="font-medium">{o.user_name}</span><span className="block text-[12px] text-ink-3">{o.user_code} · {o.department}</span></Td>
                <Td className="text-[13px] text-ink-2">{o.phone ? <span className="flex items-center gap-1.5"><Ico as={Phone} size={14} />{o.phone}</span> : null}<span className="block">{o.email}</span></Td>
                <Td className="tnum text-ink-2 whitespace-nowrap">{fmtDateTime(o.due_at)}</Td>
                <Td right className="font-medium text-danger-ink whitespace-nowrap">{fmtDurationLong(live(o.due_at))}</Td>
                <Td>
                  <Button size="sm" variant="ghost" icon={MessageCircle} onClick={() => remindWa(o.id)}>Ingatkan via WA</Button>
                  <Button size="sm" variant="ghost" icon={Mail} loading={busy === o.id} onClick={() => resend(o.id)}>Kirim ulang email</Button>
                </Td>
              </Tr>
            ))}
          </Table>
        )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
      <Dialog open={!!wa} onClose={() => setWa(null)} title="Ingatkan lewat WhatsApp">
        {wa && (
          <div className="flex flex-col items-center gap-3 text-center">
            <img src={wa.qr} alt="QR link WhatsApp" width={280} height={280} className="border border-line bg-white" />
            <p className="text-sm text-ink-2">Pindai dengan kamera HP Tool Master, lalu tekan kirim di WhatsApp.</p>
            <p className="border border-line bg-page p-3 text-left text-sm">{wa.message}</p>
            <a href={wa.url} target="_blank" rel="noreferrer" className="text-sm font-medium underline">Buka WhatsApp di perangkat ini (+{wa.phone})</a>
          </div>
        )}
      </Dialog>
    </>
  );
}

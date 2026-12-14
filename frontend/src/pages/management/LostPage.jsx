import { useState } from 'react';
import { Mail } from 'lucide-react';
import { get, post, patch } from '../../api/client.js';
import { useFetch } from '../../hooks/useFetch.js';
import { useAuth } from '../../hooks/useAuth.jsx';
import { fmtDateTime } from '../../lib/format.js';
import { REPLACEMENT_STATUS } from '../../lib/status.js';
import { Alert, AssetCode, Button, Dialog, Dl, Drawer, Empty, Field, Input, PageHeader, Select, Spinner, Table, Tabs, Td, Tr, useToast } from '../../components/ui.jsx';

const NEXT = { pending: ['approved', 'rejected'], approved: ['purchased'], purchased: ['received'], rejected: [], received: [] };
const EMAIL = { pending: ['Menunggu', 'text-ink-2'], sent: ['Terkirim', 'text-ok-ink'], failed: ['Gagal', 'text-danger-ink'] };
const SLOT = { pending: 'Menunggu Admin', released: 'Dilepas', retained: 'Ditahan' };

function ReportDetail({ id, onClose, onChanged }) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const { data: r, loading, reload } = useFetch(() => get(`/lost-reports/${id}`), [id]);
  const [decision, setDecision] = useState(null);
  const [note, setNote] = useState('');
  const decide = async () => {
    try {
      await post(`/lost-reports/${id}/slot-decision`, { decision, note: note || undefined });
      toast(decision === 'released' ? 'Slot peminjam dilepas' : 'Slot peminjam tetap ditahan');
      setDecision(null);
      reload(true);
      onChanged();
    } catch (e) { toast(e.message, 'danger'); }
  };
  return (
    <Drawer open onClose={onClose} title={r ? <span className="flex items-center gap-2"><AssetCode code={r.tool_code} />Laporan kehilangan</span> : 'Laporan'}>
      {loading ? <Spinner /> : r && (
        <div className="flex flex-col gap-5">
          <Dl items={[
            ['Tool', `${r.tool_code} ${r.tool_name}`], ['Kategori', r.category], ['Serial', r.serial_number || '–'],
            ['Waktu hilang', fmtDateTime(r.lost_at)], ['Peminjam terakhir', r.last_borrower_name ? `${r.last_borrower_name} (${r.last_borrower_code})` : '–'],
            ['Transaksi', r.txn_code || '–'], ['Dilaporkan', `${r.reported_by_name}, ${fmtDateTime(r.created_at)}`],
            ['Keputusan slot', r.transaction_id ? `${SLOT[r.slot_decision]}${r.decided_by_name ? ` oleh ${r.decided_by_name}` : ''}` : 'Tidak ada pinjaman aktif'],
            ['Pengadaan', REPLACEMENT_STATUS[r.replacement_status]], ['Email', EMAIL[r.email_status]?.[0]],
          ]} />
          <div><p className="mb-1 text-[13px] text-ink-3">Keterangan</p><p className="whitespace-pre-wrap text-sm">{r.description}</p></div>
          {r.slot_decision === 'pending' && r.transaction_id && (isAdmin ? (
            <div className="flex flex-col gap-3 border border-line p-4">
              <p className="text-sm font-medium">Putuskan slot peminjam</p>
              <p className="text-[13px] text-ink-3">Dilepas: slot {r.last_borrower_name} kembali. Ditahan: slot tetap terpakai sebagai tanggung jawab peminjam.</p>
              <div className="flex gap-2"><Button variant="primary" onClick={() => setDecision('released')}>Lepas slot</Button><Button onClick={() => setDecision('retained')}>Tahan slot</Button></div>
            </div>
          ) : <Alert tone="info" title="Menunggu keputusan Admin">Slot peminjam tetap terpakai sampai Admin memutuskan.</Alert>)}
        </div>
      )}
      <Dialog open={!!decision} onClose={() => setDecision(null)} title={decision === 'released' ? 'Lepas slot peminjam?' : 'Tahan slot peminjam?'}
        footer={<><Button onClick={() => setDecision(null)}>Batal</Button><Button variant="primary" onClick={decide}>Simpan keputusan</Button></>}>
        <Field label="Catatan (opsional)"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
      </Dialog>
    </Drawer>
  );
}

function StatusDialog({ rr, onClose, onDone }) {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState(rr?.purchase_notes || '');
  if (!rr) return null;
  const save = async () => {
    try { await patch(`/replacement-requests/${rr.id}/status`, { status, purchase_notes: notes || undefined }); toast(`Status pengadaan: ${REPLACEMENT_STATUS[status]}`); onDone(); } catch (e) { toast(e.message, 'danger'); }
  };
  return (
    <Dialog open onClose={onClose} title={`Ubah status pengadaan ${rr.tool_code}`}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" disabled={!status} onClick={save}>Simpan</Button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-2">Status sekarang: <b className="font-medium">{REPLACEMENT_STATUS[rr.status]}</b>. Alur: Pending → Approved/Rejected, Approved → Purchased → Received.</p>
        <Field label="Status baru"><Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Pilih</option>{NEXT[rr.status].map((s) => <option key={s} value={s}>{REPLACEMENT_STATUS[s]}</option>)}</Select></Field>
        <Field label="Catatan pembelian"><Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="No. PO, vendor, harga" /></Field>
      </div>
    </Dialog>
  );
}

export default function LostPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('reports');
  const [selected, setSelected] = useState(null);
  const [editRr, setEditRr] = useState(null);
  const reports = useFetch(() => get('/lost-reports', { limit: 100 }), []);
  const requests = useFetch(() => get('/replacement-requests'), []);
  const reloadAll = () => { reports.reload(true); requests.reload(true); };
  const resend = async (id) => {
    try { const { data } = await post(`/replacement-requests/${id}/resend-email`); toast(data.email_status === 'sent' ? 'Email terkirim' : 'Email diantrekan, akan dicoba ulang', data.email_status === 'sent' ? 'ok' : 'info'); reloadAll(); } catch (e) { toast(e.message, 'danger'); }
  };
  const pendingSlots = reports.data?.filter((r) => r.slot_decision === 'pending' && r.transaction_id).length || 0;
  const failed = requests.data?.filter((r) => r.email_status === 'failed').length || 0;

  return (
    <>
      <PageHeader title="Lost & pengadaan" sub="Tandai tool hilang dari Tool Database. Laporan dan Replacement Request muncul di sini." />
      {failed > 0 && <div className="mb-4"><Alert tone="danger" title={`${failed} email laporan kehilangan gagal terkirim`}>Periksa konfigurasi SMTP dan penerima di Settings, lalu tekan Kirim ulang.</Alert></div>}
      {isAdmin && pendingSlots > 0 && <div className="mb-4"><Alert tone="warn" title={`${pendingSlots} laporan menunggu keputusan slot`}>Buka laporan untuk melepas atau menahan slot peminjam.</Alert></div>}
      <div className="border border-line bg-card">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: 'reports', label: 'Laporan kehilangan', count: reports.meta?.total }, { value: 'requests', label: 'Replacement Request', count: requests.data?.length }]} />
        {tab === 'reports' && (reports.loading ? <Spinner /> : !reports.data?.length ? <div className="p-4"><Empty title="Belum ada laporan kehilangan" /></div> : (
          <Table head={['Tool', 'Waktu hilang', 'Peminjam terakhir', 'Slot', 'Pengadaan', 'Pelapor']}>
            {reports.data.map((r) => (
              <Tr key={r.id} onClick={() => setSelected(r.id)}>
                <Td><span className="flex items-center gap-2"><AssetCode code={r.tool_code} />{r.tool_name}</span></Td>
                <Td className="tnum text-ink-2 whitespace-nowrap">{fmtDateTime(r.lost_at)}</Td>
                <Td>{r.last_borrower_name || '–'}</Td>
                <Td className={r.slot_decision === 'pending' && r.transaction_id ? 'font-medium text-[#7a5a00]' : 'text-ink-2'}>{r.transaction_id ? SLOT[r.slot_decision] : '–'}</Td>
                <Td>{REPLACEMENT_STATUS[r.replacement_status]}</Td>
                <Td className="text-ink-2">{r.reported_by_name}</Td>
              </Tr>
            ))}
          </Table>
        ))}
        {tab === 'requests' && (requests.loading ? <Spinner /> : !requests.data?.length ? <div className="p-4"><Empty title="Belum ada permintaan pengadaan" /></div> : (
          <Table head={['Tool', 'Diminta', 'Status', 'Email', 'Catatan', '']}>
            {requests.data.map((r) => (
              <Tr key={r.id}>
                <Td><span className="flex items-center gap-2"><AssetCode code={r.tool_code} />{r.tool_name}</span></Td>
                <Td className="text-ink-2"><span className="tnum whitespace-nowrap">{fmtDateTime(r.created_at)}</span><span className="block text-[12px] text-ink-3">{r.requested_by_name}</span></Td>
                <Td className="font-medium">{REPLACEMENT_STATUS[r.status]}</Td>
                <Td className={EMAIL[r.email_status][1]}>{EMAIL[r.email_status][0]}</Td>
                <Td className="max-w-64 truncate text-ink-2">{r.purchase_notes || '–'}</Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    {r.email_status !== 'sent' && <Button size="sm" variant="ghost" icon={Mail} onClick={() => resend(r.id)}>Kirim ulang</Button>}
                    {isAdmin && NEXT[r.status].length > 0 && <Button size="sm" onClick={() => setEditRr(r)}>Ubah status</Button>}
                  </div>
                </Td>
              </Tr>
            ))}
          </Table>
        ))}
      </div>
      {selected && <ReportDetail id={selected} onClose={() => setSelected(null)} onChanged={reloadAll} />}
      {editRr && <StatusDialog rr={editRr} onClose={() => setEditRr(null)} onDone={() => { setEditRr(null); reloadAll(); }} />}
    </>
  );
}

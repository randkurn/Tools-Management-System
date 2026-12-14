import { useState } from 'react';
import { Send } from 'lucide-react';
import { get, post } from '../../api/client.js';
import { useFetch } from '../../hooks/useFetch.js';
import { fmtDateTime } from '../../lib/format.js';
import { Button, Dialog, Empty, Field, Input, PageHeader, Pagination, Select, Spinner, Table, Td, Textarea, Tr, useToast } from '../../components/ui.jsx';

const ST = { pending: ['Antre', 'text-ink-2'], sent: ['Terkirim', 'text-ok-ink'], failed: ['Gagal', 'text-danger-ink'] };

export default function EmailPage() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ channel: 'email', recipient: '', title: '', message: '' });
  const { data, meta, loading, reload } = useFetch(() => get('/notifications/email-outbox', { status, page, limit: 30 }), [status, page]);
  const send = async () => {
    try {
      await post('/notifications/send', { type: 'system', ...f, recipient: f.channel === 'email' ? f.recipient : undefined });
      toast(f.channel === 'email' ? 'Email diantrekan' : 'Notifikasi in-app dikirim ke semua staf');
      setOpen(false);
      setF({ channel: 'email', recipient: '', title: '', message: '' });
      reload(true);
    } catch (e) { toast(e.message, 'danger'); }
  };
  return (
    <>
      <PageHeader title="Antrean email" sub="Email dicoba sampai 3 kali. Gagal final memberi notifikasi ke Admin." actions={<Button variant="primary" icon={Send} onClick={() => setOpen(true)}>Kirim pemberitahuan</Button>} />
      <div className="border border-line bg-card">
        <div className="border-b border-line p-3"><Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="sm:w-56" aria-label="Status kirim"><option value="">Semua status</option><option value="pending">Antre</option><option value="sent">Terkirim</option><option value="failed">Gagal</option></Select></div>
        {loading && !data ? <Spinner /> : !data?.length ? <div className="p-4"><Empty title="Antrean kosong" /></div> : (
          <Table head={['Dibuat', 'Subjek', 'Penerima', 'Status', { label: 'Percobaan', right: true }, 'Terkirim']}>
            {data.map((n) => (
              <Tr key={n.id}>
                <Td className="tnum whitespace-nowrap text-ink-2">{fmtDateTime(n.created_at)}</Td>
                <Td>{n.title}</Td>
                <Td className="text-ink-2">{n.recipient || <span className="text-danger-ink">kosong</span>}</Td>
                <Td className={ST[n.delivery_status][1]}>{ST[n.delivery_status][0]}</Td>
                <Td right>{n.retry_count}</Td>
                <Td className="tnum text-ink-2">{fmtDateTime(n.sent_at)}</Td>
              </Tr>
            ))}
          </Table>
        )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Kirim pemberitahuan"
        footer={<><Button onClick={() => setOpen(false)}>Batal</Button><Button variant="primary" icon={Send} disabled={!f.message || (f.channel === 'email' && !f.recipient)} onClick={send}>Kirim</Button></>}>
        <div className="flex flex-col gap-4">
          <Field label="Channel"><Select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })}><option value="email">Email</option><option value="in_app">In-app (semua staf)</option></Select></Field>
          {f.channel === 'email' && <Field label="Penerima" required><Input type="email" value={f.recipient} onChange={(e) => setF({ ...f, recipient: e.target.value })} /></Field>}
          <Field label="Judul"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={150} /></Field>
          <Field label="Pesan" required><Textarea value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} maxLength={2000} /></Field>
        </div>
      </Dialog>
    </>
  );
}

import { useState } from 'react';
import { CheckCheck, ArrowUpRight, Undo2, AlarmClock, CircleSlash, Info } from 'lucide-react';
import { get, patch, post } from '../../api/client.js';
import { useFetch } from '../../hooks/useFetch.js';
import { fmtDateTime } from '../../lib/format.js';
import { Button, Empty, Ico, PageHeader, Pagination, Spinner, Tabs, useToast } from '../../components/ui.jsx';

const TYPE = { borrow: [ArrowUpRight, 'Peminjaman'], return: [Undo2, 'Pengembalian'], overdue: [AlarmClock, 'Overdue'], lost: [CircleSlash, 'Lost'], system: [Info, 'Sistem'] };

export default function NotificationsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const { data, meta, loading, reload } = useFetch(() => get('/notifications', { unread: tab === 'unread' ? 'true' : undefined, page, limit: 30 }), [tab, page]);
  const read = async (n) => { if (!n.is_read) { await patch(`/notifications/${n.id}/read`).catch(() => {}); reload(true); } };
  const readAll = async () => { const { data: r } = await post('/notifications/read-all'); toast(`${r.updated} notifikasi ditandai dibaca`); reload(true); };
  return (
    <>
      <PageHeader title="Notifikasi" sub="Peminjaman, pengembalian, overdue, kehilangan, dan pesan sistem sesuai peran Anda"
        actions={<Button icon={CheckCheck} onClick={readAll} disabled={!meta?.unread}>Tandai semua dibaca</Button>} />
      <div className="border border-line bg-card">
        <Tabs value={tab} onChange={(v) => { setTab(v); setPage(1); }} tabs={[{ value: 'all', label: 'Semua' }, { value: 'unread', label: 'Belum dibaca', count: meta?.unread }]} />
        {loading && !data ? <Spinner /> : !data?.length ? <div className="p-4"><Empty title="Tidak ada notifikasi" /></div> : (
          <ul className="divide-y divide-line">
            {data.map((n) => {
              const [I, l] = TYPE[n.type] || TYPE.system;
              return (
                <li key={n.id}>
                  <button type="button" onClick={() => read(n)} className={`flex w-full items-start gap-3 px-4 py-3 text-left ${n.is_read ? '' : 'bg-accent-soft/60'} hover:bg-page`}>
                    <span className={`mt-0.5 ${n.type === 'overdue' || n.type === 'lost' ? 'text-danger-ink' : 'text-ink-3'}`}><Ico as={I} size={18} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className={`text-sm ${n.is_read ? 'text-ink-2' : 'font-medium text-ink'}`}>{n.title}</span>
                        <span className="font-mono text-[12px] text-ink-3 tnum">{fmtDateTime(n.created_at)}</span>
                      </span>
                      <span className="mt-0.5 block text-[13px] text-ink-2">{n.message}</span>
                      <span className="mt-1 block text-[12px] text-ink-3">{l}{!n.is_read && ' · belum dibaca'}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
    </>
  );
}

import { useEffect, useState } from 'react';
import { get } from '../../api/client.js';
import { useFetch, useDebounced } from '../../hooks/useFetch.js';
import { fmtDateTime, wibDateToIsoEnd, wibDateToIsoStart } from '../../lib/format.js';
import { Field, Input, PageHeader, Pagination, Spinner, Table, Td, Tr, Empty } from '../../components/ui.jsx';

function Json({ value }) {
  if (!value) return <span className="text-ink-3">–</span>;
  const s = JSON.stringify(value);
  return <code className="block max-w-[360px] truncate font-mono text-[12px] text-ink-2" title={JSON.stringify(value, null, 2)}>{s}</code>;
}

export default function AuditPage() {
  const [f, setF] = useState({ actor: '', action: '', entity: '', date_from: '', date_to: '' });
  const [page, setPage] = useState(1);
  const actor = useDebounced(f.actor);
  const action = useDebounced(f.action);
  const query = { actor, action, entity: f.entity, date_from: wibDateToIsoStart(f.date_from), date_to: wibDateToIsoEnd(f.date_to) };
  const key = JSON.stringify(query);
  useEffect(() => setPage(1), [key]);
  const { data, meta, loading } = useFetch(() => get('/audit-logs', { ...query, page, limit: 50 }), [key, page]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <PageHeader title="Audit log" sub="Append-only. Role aplikasi di database tidak punya hak UPDATE atau DELETE." />
      <div className="border border-line bg-card">
        <div className="grid gap-3 border-b border-line p-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Aktor"><Input value={f.actor} onChange={set('actor')} placeholder="username atau SYSTEM" /></Field>
          <Field label="Aksi"><Input value={f.action} onChange={set('action')} placeholder="BORROW, LOGIN" /></Field>
          <Field label="Entitas"><Input value={f.entity} onChange={set('entity')} placeholder="transactions" /></Field>
          <Field label="Dari"><Input type="date" value={f.date_from} onChange={set('date_from')} /></Field>
          <Field label="Sampai"><Input type="date" value={f.date_to} onChange={set('date_to')} /></Field>
        </div>
        {loading && !data ? <Spinner /> : !data?.length ? <div className="p-4"><Empty title="Tidak ada catatan" /></div> : (
          <Table head={['Waktu', 'Aktor', 'Aksi', 'Entitas', 'Sebelum', 'Sesudah', 'IP']}>
            {data.map((l) => (
              <Tr key={l.id}>
                <Td className="tnum whitespace-nowrap text-ink-2">{fmtDateTime(l.created_at)}</Td>
                <Td>{l.actor_username ? <><span className="font-mono text-[13px]">{l.actor_username}</span><span className="block text-[12px] text-ink-3">{l.actor_role}</span></> : <span className="text-ink-3">{l.actor_role}</span>}</Td>
                <Td className="font-mono text-[12px]">{l.action}</Td>
                <Td className="text-[13px] text-ink-2">{l.entity_type}<span className="block max-w-[140px] truncate font-mono text-[11px] text-ink-3">{l.entity_id}</span></Td>
                <Td><Json value={l.old_value} /></Td>
                <Td><Json value={l.new_value} /></Td>
                <Td className="font-mono text-[12px] text-ink-3">{l.ip_address || '–'}</Td>
              </Tr>
            ))}
          </Table>
        )}
        <Pagination meta={meta} onPage={setPage} />
      </div>
    </>
  );
}

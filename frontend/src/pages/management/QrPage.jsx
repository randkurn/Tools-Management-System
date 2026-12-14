import { useState } from 'react';
import { get } from '../../api/client.js';
import { useFetch, useDebounced } from '../../hooks/useFetch.js';
import { useAuth } from '../../hooks/useAuth.jsx';
import { AssetCode, Empty, Field, Input, PageHeader, Panel, Select, Spinner } from '../../components/ui.jsx';
import { QrImage } from '../../components/QrImage.jsx';

// QR Code Generator: pilih tipe dan entitas, pratinjau, unduh, cetak label
export default function QrPage() {
  const { isAdmin } = useAuth();
  const [type, setType] = useState('tool');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const dq = useDebounced(q);
  const list = useFetch(() => {
    if (type === 'tool') return get('/tools', { q: dq, limit: 50 });
    if (type === 'user') return get('/users', { q: dq, limit: 50 });
    return get('/staff');
  }, [type, dq]);
  const rows = (list.data || []).map((r) => (type === 'tool'
    ? { id: r.id, code: r.tool_code, name: r.name, src: `/api/tools/${r.id}/qr` }
    : type === 'user' ? { id: r.id, code: r.user_code, name: r.full_name, src: `/api/users/${r.id}/qr` }
      : { id: r.id, code: r.username, name: r.full_name, src: `/api/staff/${r.id}/qr` }))
    .filter((r) => type !== 'tool_master' || !dq || `${r.code} ${r.name}`.toLowerCase().includes(dq.toLowerCase()));
  const current = rows.find((r) => r.id === sel) || null;

  return (
    <>
      <PageHeader title="QR Generator" sub="QR dibuat otomatis saat data ditambahkan. Di sini Anda mencetak ulang atau mengunduhnya. Regenerate ada di detail tool/user." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
        <Panel pad={false}>
          <div className="grid gap-3 border-b border-line p-3 sm:grid-cols-[200px_1fr]">
            <Field label="Tipe"><Select value={type} onChange={(e) => { setType(e.target.value); setSel(null); }}>
              <option value="tool">Tool</option><option value="user">User peminjam</option>{isAdmin && <option value="tool_master">Tool Master</option>}
            </Select></Field>
            <Field label="Cari"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kode atau nama" /></Field>
          </div>
          {list.loading ? <Spinner /> : !rows.length ? <div className="p-4"><Empty title="Tidak ada data" /></div> : (
            <ul className="max-h-[560px] divide-y divide-line overflow-y-auto">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSel(r.id)} className={`flex h-12 w-full items-center gap-3 px-3 text-left text-sm ${sel === r.id ? 'bg-accent-soft' : 'hover:bg-page'}`}>
                    <AssetCode code={r.code} /><span className="truncate">{r.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Pratinjau">
          {current ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm"><AssetCode code={current.code} /> {current.name}</p>
              <QrImage key={current.src} src={current.src} code={current.code} name={current.name} />
              <p className="text-[12px] text-ink-3">Label cetak 30 x 30 mm untuk QR (minimal 2 x 2 cm). Laminasi bila menempel di alat.</p>
            </div>
          ) : <p className="text-sm text-ink-3">Pilih data di kiri.</p>}
        </Panel>
      </div>
    </>
  );
}

import { useAuth } from '../../hooks/useAuth.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { get } from '../../api/client.js';
import { fmtDateTime } from '../../lib/format.js';
import { Alert, Dl, PageHeader, Panel, Spinner } from '../../components/ui.jsx';
import { QrImage } from '../../components/QrImage.jsx';

export default function ProfilePage() {
  const { user, isAdmin } = useAuth();
  const { data, loading } = useFetch(() => get('/staff/me/qr-payload'), []);
  return (
    <>
      <PageHeader title="Profil dan QR saya" sub="QR Tool Master dipindai di langkah pertama peminjaman dan pengembalian" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Akun">
          <Dl items={[['Nama', user.full_name], ['Username', user.username], ['Email', user.email], ['Peran', isAdmin ? 'Admin' : 'Tool Master']]} />
        </Panel>
        <Panel title="QR Tool Master">
          {loading ? <Spinner /> : (
            <div className="flex flex-col gap-4">
              <QrImage src="/api/staff/me/qr" code={user.username} name={user.full_name} version={data?.generated_at} />
              <p className="text-[13px] text-ink-3">Dibuat {fmtDateTime(data?.generated_at)}</p>
              <Alert tone="info" title="QR harus milik akun yang login">Sistem menolak transaksi bila QR Tool Master yang dipindai berbeda dari akun ini. Bila QR hilang, minta Admin membuat QR baru.</Alert>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

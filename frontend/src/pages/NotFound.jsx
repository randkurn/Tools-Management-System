import { Link } from 'react-router-dom';

export default function NotFound({ forbidden }) {
  return (
    <div className="py-16">
      <p className="font-mono text-[13px] text-ink-3">{forbidden ? '403' : '404'}</p>
      <h1 className="mt-2 text-[26px] font-medium">{forbidden ? 'Halaman ini khusus Admin' : 'Halaman tidak ditemukan'}</h1>
      <Link to="/" className="mt-4 inline-block text-sm text-accent underline underline-offset-4">Kembali ke Home</Link>
    </div>
  );
}

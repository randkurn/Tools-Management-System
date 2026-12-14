import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.jsx';
import { Mark } from '../components/Brand.jsx';
import { Alert, Button, Field, Ico, Input } from '../components/ui.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await login(form.username.trim(), form.password);
      nav(loc.state?.from && loc.state.from !== '/login' ? loc.state.from : '/', { replace: true });
    } catch (e2) {
      setErr(e2);
      setForm((f) => ({ ...f, password: '' }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_520px]">
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-accent p-10 text-white">
        <div className="flex items-center gap-3"><Mark size={32} /><span className="text-[15px] font-medium">Tool Management System</span></div>
        <PegBoard />
        <p className="max-w-md text-[15px] leading-relaxed text-white/80">Login untuk Admin dan Tool Master. Peminjam tidak perlu akun: identitasnya dibuktikan dengan QR user yang dipindai Tool Master.</p>
      </div>
      <main className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><Mark /><span className="font-medium">Tool Management System</span></div>
          <h1 className="text-[26px] font-medium">Login staf</h1>
          <p className="mt-1 text-sm text-ink-3">Admin dan Tool Master</p>
          <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
            {err && (
              <Alert tone="danger" title={err.code === 'ACCOUNT_LOCKED' ? 'Akun terkunci sementara' : err.code === 'RATE_LIMITED' ? 'Terlalu banyak percobaan' : 'Login gagal'}>
                {err.message}
              </Alert>
            )}
            <Field label="Username">
              <Input autoFocus autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
            </Field>
            <Field label="Password">
              <Input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            </Field>
            <Button type="submit" variant="primary" size="lg" icon={Lock} loading={busy} disabled={!form.username || !form.password} className="mt-2 w-full">Masuk</Button>
            <p className="text-[13px] text-ink-3">Akun terkunci 15 menit setelah 5 kali salah password.</p>
          </form>
          <Link to="/" className="mt-10 inline-flex items-center gap-2 text-sm text-ink-2 hover:text-ink"><Ico as={ArrowLeft} />Lihat status alat tanpa login</Link>
        </div>
      </main>
    </div>
  );
}

// Ilustrasi pegboard gudang alat: lubang grid dengan siluet alat tergantung
function PegBoard() {
  const holes = [];
  for (let y = 0; y < 9; y += 1) for (let x = 0; x < 12; x += 1) holes.push(<rect key={`${x}-${y}`} x={x * 40 + 18} y={y * 40 + 18} width="4" height="4" fill="rgba(255,255,255,0.18)" />);
  return (
    <svg viewBox="0 0 480 360" className="w-full max-w-[560px]" aria-hidden="true">
      {holes}
      <g fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" opacity="0.92">
        <path d="M60 60 v150 M48 60 h24 M50 210 h20 v40 h-20 z" />
        <path d="M140 60 l0 40 M128 100 h24 l-6 120 h-12 z" />
        <path d="M222 60 v20 M210 80 h24 v60 h-24 z M216 140 l-8 90 M228 140 l8 90" />
        <path d="M300 60 v30 M286 90 h28 v28 h-28 z M300 118 v110 M292 228 h16" />
        <path d="M380 60 v24 M360 84 h40 v56 h-40 z M372 140 v70 h16 v-70" />
      </g>
      <g fill="#f2c230"><rect x="356" y="250" width="48" height="10" /></g>
      <g fill="#2e9e5b"><rect x="36" y="290" width="48" height="10" /><rect x="116" y="290" width="48" height="10" /><rect x="196" y="290" width="48" height="10" /></g>
      <g fill="#d64545"><rect x="276" y="290" width="48" height="10" /></g>
      <g fill="#fff" opacity="0.5" fontFamily="IBM Plex Mono, monospace" fontSize="11">
        <text x="36" y="320">TL-0001</text><text x="116" y="320">TL-0002</text><text x="196" y="320">TL-0003</text><text x="276" y="320">TL-0004</text><text x="356" y="280">TL-0005</text>
      </g>
    </svg>
  );
}

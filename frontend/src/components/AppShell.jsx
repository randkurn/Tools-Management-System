import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid, Package, Users, History, ScanLine, Undo2, AlarmClock, CircleSlash, QrCode, FileBarChart, Bell,
  UserRound, ShieldCheck, Settings2, ScrollText, Mail, Images, HardDrive, LogOut, Menu, X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth.jsx';
import { get } from '../api/client.js';
import { Brand } from './Brand.jsx';
import { Ico, IconButton } from './ui.jsx';

const MAIN = [
  { to: '/', label: 'Home', icon: LayoutGrid, end: true },
  { to: '/tools', label: 'Tool Database', icon: Package },
  { to: '/gallery', label: 'Galeri foto', icon: Images },
  { to: '/users', label: 'User Database', icon: Users },
  { to: '/history', label: 'History', icon: History },
];
const MGMT = [
  { to: '/management/borrow', label: 'Peminjaman', icon: ScanLine },
  { to: '/management/return', label: 'Pengembalian', icon: Undo2 },
  { to: '/management/overdue', label: 'Overdue', icon: AlarmClock, badge: 'overdue' },
  { to: '/management/lost', label: 'Lost & pengadaan', icon: CircleSlash },
  { to: '/management/qr', label: 'QR Generator', icon: QrCode },
  { to: '/management/reports', label: 'Laporan', icon: FileBarChart },
  { to: '/management/notifications', label: 'Notifikasi', icon: Bell, badge: 'unread' },
  { to: '/management/profile', label: 'Profil & QR saya', icon: UserRound },
];
const ADMIN = [
  { to: '/management/staff', label: 'Akun staf', icon: ShieldCheck },
  { to: '/management/settings', label: 'Settings', icon: Settings2 },
  { to: '/management/photo-storage', label: 'Penyimpanan foto', icon: HardDrive },
  { to: '/management/audit', label: 'Audit log', icon: ScrollText },
  { to: '/management/email', label: 'Antrean email', icon: Mail },
];

function NavItem({ item, counts }) {
  const n = item.badge ? counts[item.badge] : 0;
  return (
    <NavLink to={item.to} end={item.end}
      className={({ isActive }) =>
        `flex h-9 items-center gap-2.5 px-3 text-sm transition-colors duration-150 border-l-2 ${
          isActive ? 'border-accent bg-card text-ink font-medium' : 'border-transparent text-ink-2 hover:bg-card/70 hover:text-ink'}`}>
      <Ico as={item.icon} className="shrink-0 text-ink-3" />
      <span className="flex-1 truncate">{item.label}</span>
      {n > 0 && (
        <span className={`font-mono text-[12px] tnum ${item.badge === 'overdue' ? 'text-danger-ink' : 'text-ink-3'}`}>{n}</span>
      )}
    </NavLink>
  );
}

function Section({ label, items, counts }) {
  return (
    <div className="mt-6 first:mt-0">
      {label && <p className="px-3 pb-2 text-[12px] text-ink-3">{label}</p>}
      <div className="flex flex-col gap-0.5">{items.map((i) => <NavItem key={i.to} item={i} counts={counts} />)}</div>
    </div>
  );
}

export function AppShell() {
  const { user, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({ unread: 0, overdue: 0 });
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [n, o] = await Promise.all([get('/notifications', { unread: 'true', limit: 1 }), get('/overdue', { limit: 1 })]);
        if (alive) setCounts({ unread: n.meta?.unread ?? 0, overdue: o.meta?.total ?? 0 });
      } catch { /* diabaikan */ }
    };
    load();
    const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, [loc.pathname]);

  const sidebar = (
    <nav className="flex h-full flex-col" aria-label="Navigasi utama">
      <div className="flex h-16 shrink-0 items-center border-b border-line px-4"><Brand /></div>
      <div className="flex-1 overflow-y-auto px-2 py-4">
        <Section items={MAIN} counts={counts} />
        <Section label="Management" items={MGMT} counts={counts} />
        {isAdmin && <Section label="Admin" items={ADMIN} counts={counts} />}
      </div>
      <div className="shrink-0 border-t border-line p-3">
        <div className="flex items-center gap-3 px-1">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{user.full_name}</p>
            <p className="text-[12px] text-ink-3">{isAdmin ? 'Admin' : 'Tool Master'} · {user.username}</p>
          </div>
          <IconButton icon={LogOut} label="Keluar" onClick={async () => { await logout(); nav('/'); }} />
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="no-print hidden lg:block sticky top-0 h-dvh border-r border-line bg-raised">{sidebar}</aside>
      <header className="no-print lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-card px-2">
        <IconButton icon={Menu} label="Buka menu" onClick={() => setOpen(true)} />
        <Brand />
        <span className="w-11" />
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-ink/30 lg:hidden" onClick={() => setOpen(false)}>
          <div className="enter h-full w-[280px] border-r border-line bg-raised" onClick={(e) => e.stopPropagation()}>
            <div className="absolute left-[236px] top-2"><IconButton icon={X} label="Tutup menu" onClick={() => setOpen(false)} className="bg-card" /></div>
            {sidebar}
          </div>
        </div>
      )}
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[1480px]"><Outlet /></div>
      </main>
    </div>
  );
}

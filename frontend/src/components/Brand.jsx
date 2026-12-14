import { Link } from 'react-router-dom';

// Mark datar: huruf T dari dua batang baja, warna navy solid
export function Mark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" fill="var(--color-accent)" />
      <rect x="6" y="6" width="4" height="20" fill="#fff" />
      <rect x="12" y="6" width="14" height="4" fill="#fff" />
      <rect x="17" y="12" width="4" height="14" fill="#fff" />
    </svg>
  );
}

export function Brand({ to = '/' }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 min-w-0">
      <Mark />
      <span className="flex flex-col leading-none min-w-0">
        <span className="text-[15px] font-semibold text-ink truncate">Tool Management</span>
        <span className="mt-1 text-[12px] text-ink-3 truncate">Gudang alat</span>
      </span>
    </Link>
  );
}

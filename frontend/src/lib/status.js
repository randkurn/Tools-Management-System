import { Check, ArrowUpRight, AlarmClock, CircleSlash, Hourglass, Wrench } from 'lucide-react';

// Status tool selalu: warna + ikon + teks (Phase 3 Bab 7.5)
export const TOOL_STATUS = {
  available: { label: 'Available', short: 'Tersedia', color: 'var(--color-st-available)', ink: '#1d6b3d', soft: '#e7f4ec', Icon: Check },
  borrowed: { label: 'Borrowed', short: 'Dipinjam', color: 'var(--color-st-borrowed)', ink: '#7a5a00', soft: '#fdf5d8', Icon: ArrowUpRight },
  overdue: { label: 'Overdue', short: 'Terlambat', color: 'var(--color-st-overdue)', ink: '#a12b2b', soft: '#fbeaea', Icon: AlarmClock },
  lost: { label: 'Lost', short: 'Hilang', color: 'var(--color-st-lost)', ink: '#4f4f4f', soft: '#efefef', Icon: CircleSlash },
  pending_authorization: { label: 'Pending', short: 'Menunggu otorisasi', color: 'var(--color-st-pending)', ink: '#22569e', soft: '#e8f0fb', Icon: Hourglass },
  maintenance: { label: 'Maintenance', short: 'Perbaikan', color: 'var(--color-st-maintenance)', ink: '#7c4a1f', soft: '#f6ece2', Icon: Wrench },
};

export const TXN_STATUS = {
  pending: { label: 'Pending', tone: 'pending_authorization' },
  borrowed: { label: 'Borrowed', tone: 'borrowed' },
  overdue: { label: 'Overdue', tone: 'overdue' },
  returned: { label: 'Returned', tone: 'available' },
  returned_damaged: { label: 'Returned (rusak)', tone: 'maintenance' },
  lost_open: { label: 'Lost, slot terpakai', tone: 'lost' },
  lost_closed: { label: 'Lost, slot dilepas', tone: 'lost' },
  cancelled: { label: 'Cancelled', tone: 'lost' },
};

export const CONDITION = { good: 'Baik', fair: 'Cukup', damaged: 'Rusak' };
export const ACCOUNT_STATUS = { active: 'Aktif', inactive: 'Nonaktif', suspended: 'Ditangguhkan' };
export const REPLACEMENT_STATUS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', purchased: 'Purchased', received: 'Received' };

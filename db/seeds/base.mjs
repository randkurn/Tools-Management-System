// Seed dasar: roles, categories, system_settings default (Phase 3 Bab 4.5). Idempoten.
export const DEFAULT_SETTINGS = [
  ['borrow_duration_hours', '24', 'int', 'Durasi pinjam awal (jam), bisa diubah Tool Master saat peminjaman (BR-03)'],
  ['max_borrow_hours', '720', 'int', 'Batas terlama durasi pinjam yang boleh dipilih Tool Master (jam)'],
  ['photo_retention_months', '6', 'int', 'Foto lebih lama dari ini dihapus dari server setelah masuk arsip bulanan. 0 = tidak pernah dihapus'],
  ['max_active_tools', '5', 'int', 'Kuota slot aktif per user (BR-02)'],
  ['pending_timeout_minutes', '5', 'int', 'Lama hold transaksi pending sebelum konfirmasi (BR-06)'],
  ['overdue_check_interval_min', '1', 'int', 'Interval scheduler overdue (menit)'],
  ['public_borrower_info', 'name_only', 'string', 'Info peminjam di Home publik: none / name_only / name_department'],
  ['lost_email_recipient', '', 'string', 'Email penerima laporan kehilangan (wajib diisi, B8)'],
  ['smtp_host', '', 'string', 'Host SMTP (env SMTP_HOST didahulukan)'],
  ['smtp_port', '587', 'int', 'Port SMTP'],
  ['smtp_user', '', 'string', 'User SMTP; password hanya lewat env SMTP_PASS'],
  ['smtp_from', '', 'string', 'Alamat pengirim email'],
  ['email_overdue_enabled', 'false', 'bool', 'Kirim email saat tool overdue (FR-29)'],
  ['overdue_email_recipient', '', 'string', 'Email admin penerima pemberitahuan overdue (opsional)'],
  ['whatsapp_enabled', 'false', 'bool', 'Notifikasi WhatsApp (FR-30, di luar MVP)'],
  ['login_max_attempts', '5', 'int', 'Batas gagal login sebelum dikunci'],
  ['login_lock_minutes', '15', 'int', 'Lama kunci akun (menit)'],
];

export const CATEGORIES = [
  ['Hand Tools', 'Kunci, obeng, tang, palu'],
  ['Power Tools', 'Bor, gerinda, impact driver'],
  ['Measuring', 'Jangka sorong, mikrometer, multimeter'],
  ['Electrical', 'Solder, crimping, tester'],
  ['Pneumatic', 'Peralatan angin dan fitting'],
  ['Safety', 'APD dan peralatan keselamatan'],
];

export async function seedBase(knex) {
  await knex('roles')
    .insert([
      { id: 1, name: 'ADMIN', description: 'Administrator sistem' },
      { id: 2, name: 'TOOL_MASTER', description: 'Petugas gudang alat' },
    ])
    .onConflict('id')
    .ignore();
  for (const [name, description] of CATEGORIES) {
    await knex('categories').insert({ name, description }).onConflict('name').ignore();
  }
  for (const [key, value, value_type, description] of DEFAULT_SETTINGS) {
    await knex('system_settings').insert({ key, value, value_type, description }).onConflict('key').ignore();
  }
}

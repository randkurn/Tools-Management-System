// Data demo (Phase 5 Bab 1): 3 staf, 10 user, 30 tool berbagai status,
// 1 user dengan 5 tool aktif, 1 transaksi overdue, histori pengembalian.
// Password staf demo dibuat acak dan dicetak sekali ke terminal + backend/var/demo-credentials.txt.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import argon2 from 'argon2';
import { ROOT_DIR } from '../../backend/src/config.js';

const token = () => crypto.randomBytes(16).toString('base64url');
const H = 3_600_000;
const D = 24 * H;

const STAFF = [
  { username: 'admin', full_name: 'Randy Pratama', email: 'admin@tms.local', role_id: 1 },
  { username: 'nafila', full_name: 'Nafila Azzahra', email: 'nafila@tms.local', role_id: 2 },
  { username: 'choeron', full_name: 'Choeron Maulana', email: 'choeron@tms.local', role_id: 2 },
];

const USERS = [
  ['Dimas Saputra', 'Maintenance', 'Teknisi Mekanik', '081234500101'],
  ['Siti Rahmawati', 'Engineering', 'Automation Engineer', '081234500102'],
  ['Agus Firmansyah', 'Production', 'Operator Lini 2', '081234500103'],
  ['Rina Kartika', 'Quality Control', 'QC Inspector', '081234500104'],
  ['Bayu Nugroho', 'Maintenance', 'Teknisi Elektrik', '081234500105'],
  ['Fajar Hidayat', 'R&D', 'Research Engineer', '081234500106'],
  ['Wulan Sari', 'Engineering', 'Drafter', '081234500107'],
  ['Hendra Gunawan', 'Production', 'Supervisor Lini 1', '081234500108'],
  ['Putri Ayuningtyas', 'Warehouse', 'Staf Gudang', '081234500109'],
  ['Yoga Pramudya', 'Maintenance', 'Teknisi Pneumatik', '081234500110'],
];

// [nama, kategori, brand, model, serial]
const TOOLS = [
  ['Digital Multimeter', 'Measuring', 'Fluke', '87V', 'FL87V-31027'],
  ['Digital Multimeter', 'Measuring', 'Fluke', '117', 'FL117-22841'],
  ['Clamp Meter', 'Measuring', 'Fluke', '376 FC', 'FL376-50912'],
  ['Insulation Tester', 'Measuring', 'Megger', 'MIT420/2', 'MG420-11873'],
  ['Digital Caliper 150 mm', 'Measuring', 'Mitutoyo', '500-196-30', 'MT500-88412'],
  ['Outside Micrometer 0–25 mm', 'Measuring', 'Mitutoyo', '293-240-30', 'MT293-40211'],
  ['Oscilloscope 4CH 50 MHz', 'Measuring', 'Rigol', 'DS1054Z', 'RG1054-77310'],
  ['Cordless Drill 18V', 'Power Tools', 'Makita', 'DDF485', 'MK485-90121'],
  ['Cordless Impact Driver 18V', 'Power Tools', 'Makita', 'DTD153', 'MK153-90455'],
  ['Angle Grinder 4"', 'Power Tools', 'Bosch', 'GWS 750-100', 'BS750-31008'],
  ['Rotary Hammer', 'Power Tools', 'Bosch', 'GBH 2-26 DRE', 'BS226-66420'],
  ['Heat Gun', 'Power Tools', 'Bosch', 'GHG 20-63', 'BS2063-10290'],
  ['Soldering Station', 'Electrical', 'Weller', 'WE1010', 'WL1010-55123'],
  ['Soldering Station', 'Electrical', 'Hakko', 'FX-888D', 'HK888-70014'],
  ['Crimping Tool Ferrule', 'Electrical', 'Weidmüller', 'PZ 6 Roto', 'WM6R-20871'],
  ['Wire Stripper Automatic', 'Electrical', 'Knipex', '12 62 180', null],
  ['Voltage Tester 2-Pole', 'Electrical', 'Fluke', 'T150', 'FLT150-41290'],
  ['PLC Programming Cable', 'Electrical', 'Siemens', '6ES7972-0CB20', 'SM972-30018'],
  ['Torque Wrench 1/2" 20–200 Nm', 'Hand Tools', 'Tohnichi', 'QL200N4', 'TN200-80045'],
  ['Screwdriver Set VDE 7 pcs', 'Hand Tools', 'Wera', 'Kraftform 160 i/7', null],
  ['Combination Pliers', 'Hand Tools', 'Knipex', '03 06 200', null],
  ['Hex Key Set Ball End', 'Hand Tools', 'Bondhus', 'BLX13', null],
  ['Socket Set 1/2" 24 pcs', 'Hand Tools', 'Tekiro', 'SS-SC1224', null],
  ['Pipe Wrench 14"', 'Hand Tools', 'Ridgid', '31020', null],
  ['Pneumatic Tube Cutter', 'Pneumatic', 'Festo', 'ASC-1', 'FS-ASC1-1031'],
  ['Pressure Gauge Kit 0–10 bar', 'Pneumatic', 'SMC', 'GZ46-K', 'SMC46-40711'],
  ['Air Blow Gun', 'Pneumatic', 'SMC', 'VMG11', null],
  ['Safety Harness Full Body', 'Safety', 'Adela', 'H-4501', 'AD4501-0091'],
  ['Lockout Tagout Kit', 'Safety', 'Brady', 'LK-ELEC', 'BRLK-22017'],
  ['Face Shield Grinding', 'Safety', '3M', 'H8A', null],
];

export async function seedDemo(knex) {
  const [{ count }] = await knex('tools').count('* as count');
  if (Number(count) > 0) {
    console.log('Data demo dilewati: tabel tools sudah berisi data.');
    return;
  }
  const now = Date.now();
  const creds = [];
  const staff = [];
  for (const s of STAFF) {
    const pw = `${s.username}-${crypto.randomBytes(4).toString('hex')}`;
    const [row] = await knex('tool_masters')
      .insert({ ...s, password_hash: await argon2.hash(pw, { type: argon2.argon2id }) })
      .onConflict('username')
      .ignore()
      .returning('*');
    const rec = row || (await knex('tool_masters').where({ username: s.username }).first());
    if (row) creds.push(`${s.username.padEnd(10)} ${pw}   (${s.role_id === 1 ? 'Admin' : 'Tool Master'})`);
    if (!(await knex('qr_codes').where({ tool_master_id: rec.id, is_active: true }).first())) {
      await knex('qr_codes').insert({ qr_token: token(), qr_type: 'tool_master', tool_master_id: rec.id });
    }
    staff.push(rec);
  }
  const [admin, tm1, tm2] = staff;

  const users = [];
  for (const [i, [full_name, department, position, phone]] of USERS.entries()) {
    const { rows } = await knex.raw("SELECT nextval('user_code_seq') AS n");
    const email = `${full_name.toLowerCase().split(' ')[0]}.${full_name.toLowerCase().split(' ')[1]}@auto-demo.local`;
    const [u] = await knex('users')
      .insert({ user_code: `USR-${String(rows[0].n).padStart(4, '0')}`, full_name, email, phone, department, position,
        account_status: i === 9 ? 'inactive' : 'active', registered_at: new Date(now - (60 - i) * D) })
      .returning('*');
    await knex('qr_codes').insert({ qr_token: token(), qr_type: 'user', user_id: u.id });
    users.push(u);
  }

  const cats = Object.fromEntries((await knex('categories').select('id', 'name')).map((c) => [c.name, c.id]));
  const tools = [];
  for (const [name, cat, brand, model, serial] of TOOLS) {
    const { rows } = await knex.raw("SELECT nextval('tool_code_seq') AS n");
    const [t] = await knex('tools')
      .insert({ tool_code: `TL-${String(rows[0].n).padStart(4, '0')}`, name, category_id: cats[cat], brand, model, serial_number: serial,
        created_by: admin.id, created_at: new Date(now - 45 * D) })
      .returning('*');
    await knex('qr_codes').insert({ qr_token: token(), qr_type: 'tool', tool_id: t.id });
    tools.push(t);
  }

  let seq = 0;
  async function txn(tool, user, tm, { status, borrowedAgo, durationH = 24, returnedAfterH, condition }) {
    seq += 1;
    const borrowedAt = new Date(now - borrowedAgo);
    const dueAt = new Date(borrowedAt.getTime() + durationH * H);
    const returnedAt = returnedAfterH != null ? new Date(borrowedAt.getTime() + returnedAfterH * H) : null;
    const overdueMin = returnedAt && returnedAt > dueAt ? Math.floor((returnedAt - dueAt) / 60_000) : 0;
    const day = new Date(borrowedAt.getTime() + 7 * H).toISOString().slice(0, 10).replaceAll('-', '');
    await knex.raw("SELECT nextval('txn_code_seq')");
    const [x] = await knex('transactions')
      .insert({ txn_code: `TRX-${day}-${String(seq).padStart(4, '0')}`, tool_id: tool.id, user_id: user.id, authorized_by: tm.id,
        returned_to: returnedAt ? tm.id : null, status, borrowed_at: borrowedAt, due_at: dueAt, returned_at: returnedAt,
        overdue_minutes: overdueMin, return_condition: condition || null, created_at: borrowedAt, updated_at: returnedAt || borrowedAt })
      .returning('*');
    await knex('audit_logs').insert({ actor_id: tm.id, actor_role: tm.role_id === 1 ? 'ADMIN' : 'TOOL_MASTER', action: 'BORROW_CREATED',
      entity_type: 'transactions', entity_id: x.id, new_value: JSON.stringify({ seed: true, tool_code: tool.tool_code, user_code: user.user_code }), created_at: borrowedAt });
    if (returnedAt) {
      await knex('audit_logs').insert({ actor_id: tm.id, actor_role: 'TOOL_MASTER', action: 'RETURN_COMPLETED', entity_type: 'transactions',
        entity_id: x.id, new_value: JSON.stringify({ seed: true, condition, overdue_minutes: overdueMin }), created_at: returnedAt });
    }
    return x;
  }
  const setTool = (t, current_status, extra = {}) => knex('tools').where({ id: t.id }).update({ current_status, ...extra });

  // Histori selesai (14 hari terakhir)
  const history = [
    [0, 1, 13, 20], [4, 2, 12, 23], [7, 0, 11, 30], [12, 3, 10, 8], [18, 4, 9, 22], [8, 5, 8, 26],
    [2, 6, 7, 5], [13, 7, 6, 21], [24, 2, 5, 18], [19, 1, 4, 47], [9, 3, 3, 12], [16, 5, 2, 6],
  ];
  for (const [ti, ui, daysAgo, afterH] of history) {
    await txn(tools[ti], users[ui], ti % 2 ? tm1 : tm2, { status: 'returned', borrowedAgo: daysAgo * D, returnedAfterH: afterH, condition: 'good' });
  }
  await txn(tools[10], users[4], tm1, { status: 'returned_damaged', borrowedAgo: 6 * D, returnedAfterH: 20, condition: 'damaged' });

  // Dimas (USR-0001): 5 tool aktif = 4 borrowed + 1 overdue
  const dimas = users[0];
  for (const [ti, agoH] of [[0, 3], [7, 5], [12, 2], [18, 6]]) {
    await txn(tools[ti], dimas, tm1, { status: 'borrowed', borrowedAgo: agoH * H });
    await setTool(tools[ti], 'borrowed');
  }
  await txn(tools[24], dimas, tm2, { status: 'overdue', borrowedAgo: 31 * H });
  await setTool(tools[24], 'overdue');

  // Peminjaman aktif lain
  await txn(tools[2], users[1], tm2, { status: 'borrowed', borrowedAgo: 4 * H });
  await setTool(tools[2], 'borrowed');
  await txn(tools[8], users[2], tm1, { status: 'borrowed', borrowedAgo: 20 * H });
  await setTool(tools[8], 'borrowed');
  await txn(tools[19], users[5], tm1, { status: 'borrowed', borrowedAgo: 9 * H });
  await setTool(tools[19], 'borrowed');

  // Lost saat dipinjam: slot Bayu masih terpakai menunggu keputusan Admin
  const lostTxn = await txn(tools[27], users[4], tm2, { status: 'lost_open', borrowedAgo: 3 * D });
  await setTool(tools[27], 'lost');
  const [lr] = await knex('lost_reports')
    .insert({ tool_id: tools[27].id, transaction_id: lostTxn.id, last_borrower_id: users[4].id, reported_by: tm2.id,
      lost_at: new Date(now - 2 * D), description: 'Harness tidak ditemukan setelah pekerjaan di atap gedung B. Sudah dicari di area kerja dan loker.',
      status: 'open', slot_decision: 'pending', created_at: new Date(now - 2 * D + 2 * H) })
    .returning('*');
  await knex('replacement_requests').insert({ lost_report_id: lr.id, requested_by: tm2.id, status: 'approved', email_status: 'sent',
    email_sent_at: new Date(now - 2 * D + 2 * H), updated_by: admin.id, purchase_notes: 'Disetujui, PO menunggu vendor', created_at: new Date(now - 2 * D + 2 * H) });

  // Maintenance
  await setTool(tools[10], 'maintenance', { condition: 'damaged' });
  await setTool(tools[22], 'maintenance', { condition: 'fair' });

  // Notifikasi in-app awal
  await knex('notifications').insert([
    { type: 'overdue', channel: 'in_app', title: `${tools[24].tool_code} terlambat dikembalikan`, message: `${tools[24].name} dipinjam ${dimas.full_name} melewati batas waktu.`,
      tool_id: tools[24].id, target_role: 'all', delivery_status: 'sent', sent_at: new Date(now - 7 * H), created_at: new Date(now - 7 * H) },
    { type: 'lost', channel: 'in_app', title: `${tools[27].tool_code} dilaporkan hilang`, message: `${tools[27].name} dilaporkan hilang oleh ${tm2.full_name}. Slot peminjam menunggu keputusan Admin.`,
      tool_id: tools[27].id, target_role: 'all', delivery_status: 'sent', sent_at: new Date(now - 2 * D), created_at: new Date(now - 2 * D) },
  ]);

  if (creds.length) {
    const dir = path.join(ROOT_DIR, 'backend', 'var');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'demo-credentials.txt');
    fs.writeFileSync(file, `Akun demo (dibuat ${new Date().toISOString()}). Ganti password sebelum dipakai nyata.\n${creds.join('\n')}\n`);
    console.log('Akun demo:\n  ' + creds.join('\n  '));
    console.log(`Disimpan juga di ${file}`);
  }
  console.log('Data demo selesai: 3 staf, 10 user, 30 tool.');
}

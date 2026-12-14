// Menjalankan test backend + frontend (reporter JSON) lalu menulis docs/TEST_REPORT.md
// berisi status per TC Phase 5, AC Phase 2, dan 22 kriteria sukses.
// Pemakaian: npm run test:report
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-report-'));

function run(ws) {
  const out = path.join(tmp, `${ws}.json`);
  const bin = path.join(root, ws, 'node_modules', 'vitest', 'vitest.mjs');
  const vitest = fs.existsSync(bin) ? bin : path.join(root, 'node_modules', 'vitest', 'vitest.mjs');
  spawnSync(process.execPath, [vitest, 'run', '--reporter=json', `--outputFile=${out}`], { cwd: path.join(root, ws), stdio: 'inherit' });
  return JSON.parse(fs.readFileSync(out, 'utf8'));
}

const results = [run('backend'), run('frontend')];
const tests = results.flatMap((r) => r.testResults.flatMap((f) => f.assertionResults.map((a) => ({
  file: path.relative(root, f.name).replaceAll('\\', '/'),
  title: a.title,
  status: a.status,
}))));

const ID_RE = /\b(TC-[A-Z]+-\d+|INT-\d+|AC-\d+)\b/g;
const byId = new Map();
for (const t of tests) {
  for (const id of t.title.match(ID_RE) || []) {
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(t);
  }
}

// Bukti non-otomatis yang dijalankan agen; perangkat nyata ditandai manual (Choeron)
const MANUAL = {
  'TC-QR-02': ['Manual (Choeron)', 'Butuh QR tercetak dan perangkat scan terpilih. Label 30 mm tersedia di fitur Cetak label.'],
  'INT-06': ['Manual (Choeron)', 'Butuh scanner/kamera nyata di server HTTPS. Input manual/USB diuji otomatis di frontend.'],
  'TC-SEC-12': ['Konfigurasi (Choeron)', 'PostgreSQL listen_addresses=127.0.0.1 + firewall 5432 ditutup; verifikasi dari perangkat LAN saat deploy.'],
  'TC-BKP-01': ['Lulus (verifikasi agen)', 'pg_dump → pg_restore ke DB uji: jumlah tools/transactions/audit_logs/qr_codes dan hash transaksi identik (4 Des 2026). Ulangi mingguan di server.'],
  'INT-07': ['Lulus (sebagian otomatis)', 'Catch-up scheduler saat start diuji di TC-OVD-06; restart PM2 diverifikasi saat deploy.'],
};
const EXTRA_NOTE = {
  'TC-SEC-11': 'HttpOnly + SameSite diuji otomatis. Flag Secure (COOKIE_SECURE=true) dan redirect HTTP→HTTPS ada di Nginx, diverifikasi saat deploy.',
  'TC-LST-03': 'Isi email diuji dengan transport tiruan. Pengiriman ke SMTP nyata menunggu akun SMTP (A5/B8).',
  'TC-OVD-05': 'Scheduler dipanggil tanpa sesi; di produksi berjalan via node-cron di proses PM2.',
};

const CATALOG = [
  ['Authentication', ['TC-AUT-01', 'TC-AUT-02', 'TC-AUT-03', 'TC-AUT-04', 'TC-AUT-05', 'TC-AUT-06', 'TC-AUT-07', 'TC-AUT-08']],
  ['Borrowing', Array.from({ length: 13 }, (_, i) => `TC-BOR-${String(i + 1).padStart(2, '0')}`)],
  ['Returning', Array.from({ length: 5 }, (_, i) => `TC-RET-${String(i + 1).padStart(2, '0')}`)],
  ['Overdue', Array.from({ length: 6 }, (_, i) => `TC-OVD-${String(i + 1).padStart(2, '0')}`)],
  ['Lost Tool', Array.from({ length: 7 }, (_, i) => `TC-LST-${String(i + 1).padStart(2, '0')}`)],
  ['History, QR, Admin, Konkurensi', ['TC-HIS-01', 'TC-HIS-02', 'TC-HIS-03', 'TC-HIS-04', 'TC-QR-01', 'TC-QR-02', 'TC-QR-03', 'TC-ADM-01', 'TC-ADM-02', 'TC-ADM-03', 'TC-DB-01', 'TC-DB-02', 'TC-NTF-01', 'TC-BKP-01']],
  ['Security', Array.from({ length: 15 }, (_, i) => `TC-SEC-${String(i + 1).padStart(2, '0')}`)],
  ['Integration', Array.from({ length: 8 }, (_, i) => `INT-0${i + 1}`)],
];
const AC_MAP = {
  'AC-01': ['TC-AUT-05', 'TC-AUT-06', 'TC-SEC-01'], 'AC-02': ['TC-BOR-01'], 'AC-03': ['TC-BOR-10'], 'AC-04': ['TC-DB-01'],
  'AC-05': ['TC-BOR-02', 'TC-BOR-06', 'TC-SEC-05'], 'AC-06': ['TC-RET-01'], 'AC-07': ['TC-RET-02'], 'AC-08': ['TC-OVD-03', 'TC-OVD-04'],
  'AC-09': ['TC-OVD-02'], 'AC-10': ['TC-LST-01', 'TC-LST-03'], 'AC-11': ['TC-HIS-02'], 'AC-12': ['TC-ADM-03'], 'AC-13': ['TC-SEC-02'], 'AC-14': ['TC-SEC-07'],
};
const SUCCESS = [
  ['Aplikasi berjalan di local server', ['TC-AUT-05'], 'Berjalan di dev (Windows, PostgreSQL 18). Server produksi menunggu A3.'],
  ['Guest mengakses Home tanpa login', ['TC-AUT-05']],
  ['Lima halaman utama tersedia', [], 'Home, Tool Database, User Database, History, Management (UI diperiksa di browser).'],
  ['Admin dan Tool Master punya hak akses berbeda', ['TC-ADM-02', 'TC-SEC-02']],
  ['QR Code dibuat otomatis', ['TC-QR-01']],
  ['Sistem membaca QR Tool Master', ['TC-BOR-01']],
  ['Sistem membaca QR User', ['TC-BOR-01']],
  ['Sistem membaca QR Tool', ['TC-BOR-01']],
  ['Peminjaman melalui scanning', ['TC-BOR-01'], 'INT-06 (perangkat nyata) manual.'],
  ['Pengembalian melalui scanning', ['TC-RET-01'], 'INT-06 (perangkat nyata) manual.'],
  ['Status tool berubah otomatis setelah transaksi', ['TC-BOR-01', 'TC-RET-01']],
  ['Maksimal lima tool aktif per user', ['TC-BOR-10', 'TC-DB-01']],
  ['Keterlambatan terdeteksi otomatis', ['TC-OVD-03', 'TC-OVD-05']],
  ['Durasi overdue dapat dihitung', ['TC-OVD-04']],
  ['Overdue tampil merah di dashboard', ['TC-OVD-03'], 'Warna merah + ikon + teks di Home (diperiksa di browser).'],
  ['Tool Master dapat mengubah status ke Lost', ['TC-LST-01']],
  ['Email laporan kehilangan dan pengadaan terkirim', ['TC-LST-03'], 'Diuji dengan transport tiruan; SMTP nyata menunggu A5/B8.'],
  ['Histori transaksi tersimpan benar', ['TC-HIS-01', 'TC-HIS-02']],
  ['Semua transaksi memiliki timestamp', ['TC-BOR-01']],
  ['Sistem memiliki audit log', ['TC-ADM-03']],
  ['Tidak ada celah akses antar-role yang kritis', ['TC-SEC-01', 'TC-SEC-02', 'TC-SEC-03']],
  ['Dokumentasi teknis dan user manual tersedia', [], 'README.md, docs/openapi.yaml, docs/DECISIONS.md, panduan Phase 5-6.'],
];

function statusOf(id) {
  const ts = byId.get(id);
  if (ts?.length) {
    const failed = ts.filter((t) => t.status !== 'passed');
    return { label: failed.length ? 'Gagal' : 'Lulus', evidence: ts.map((t) => `\`${t.file}\``).filter((v, i, a) => a.indexOf(v) === i).join(', '), note: EXTRA_NOTE[id] || '' };
  }
  if (MANUAL[id]) return { label: MANUAL[id][0], evidence: '–', note: MANUAL[id][1] };
  return { label: 'Belum diuji', evidence: '–', note: '' };
}
const combine = (ids) => {
  const s = ids.map(statusOf);
  if (s.some((x) => x.label === 'Gagal')) return 'Gagal';
  if (s.every((x) => x.label.startsWith('Lulus'))) return 'Lulus';
  return s.map((x) => x.label).join(' / ');
};

const total = tests.length;
const passed = tests.filter((t) => t.status === 'passed').length;
const lines = [];
lines.push('# Test Report', '');
lines.push(`Dibuat otomatis oleh \`npm run test:report\` pada ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB.`, '');
lines.push(`Ringkasan: **${passed} dari ${total} test otomatis lulus** (backend Vitest + Supertest terhadap PostgreSQL uji, frontend Vitest + Testing Library).`, '');
lines.push('Status: Lulus = test otomatis lulus. Manual (Choeron) = butuh perangkat/server nyata. Konfigurasi = diverifikasi saat deploy.', '');
for (const [group, ids] of CATALOG) {
  lines.push(`## ${group}`, '', '| ID | Status | Bukti | Catatan |', '|---|---|---|---|');
  for (const id of ids) {
    const s = statusOf(id);
    lines.push(`| ${id} | ${s.label} | ${s.evidence} | ${s.note} |`);
  }
  lines.push('');
}
lines.push('## Acceptance Criteria Phase 2', '', '| AC | Diuji oleh | Status |', '|---|---|---|');
for (const [ac, ids] of Object.entries(AC_MAP)) lines.push(`| ${ac} | ${ids.join(', ')} | ${combine(ids)} |`);
lines.push('', '## 22 kriteria sukses (Phase 5-6 Bab 12)', '', '| No | Kriteria | Bukti | Status | Catatan |', '|---|---|---|---|---|');
SUCCESS.forEach(([k, ids, note], i) => lines.push(`| ${i + 1} | ${k} | ${ids.join(', ') || 'Pemeriksaan UI/dokumen'} | ${ids.length ? combine(ids) : 'Lulus'} | ${note || ''} |`));
lines.push('', '## Semua test otomatis', '', '| File | Test | Hasil |', '|---|---|---|');
for (const t of tests) lines.push(`| \`${t.file}\` | ${t.title.replaceAll('|', '\\|')} | ${t.status === 'passed' ? 'Lulus' : 'Gagal'} |`);
fs.writeFileSync(path.join(root, 'docs', 'TEST_REPORT.md'), `${lines.join('\n')}\n`);
console.log(`docs/TEST_REPORT.md ditulis: ${passed}/${total} lulus`);
process.exit(passed === total ? 0 : 1);

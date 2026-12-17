// Menjalankan backend (watch) dan frontend (Vite) bersamaan.
// Vite dinyalakan setelah API siap supaya proxy tidak error saat halaman dibuka.
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import { config } from '../backend/src/config.js';

const procs = [];
// Di Windows p.kill() hanya menutup shell; taskkill /T ikut menutup node di bawahnya.
const kill = (p) => (process.platform === 'win32'
  ? spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
  : p.kill());
const stop = (code = 0) => { procs.filter((p) => p.exitCode === null).forEach(kill); process.exit(code); };
function start(workspace) {
  const p = spawn(`npm run dev -w ${workspace}`, { stdio: 'inherit', shell: true });
  p.on('exit', (code) => { if (code) { console.error(`proses ${workspace} keluar dengan kode ${code}`); stop(code); } });
  procs.push(p);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

const isOpen = (port, host) => new Promise((resolve) => {
  const s = net.connect({ port, host });
  s.setTimeout(1000);
  s.once('connect', () => { s.destroy(); resolve(true); });
  s.once('timeout', () => { s.destroy(); resolve(false); });
  s.once('error', () => resolve(false));
});

const dbUrl = new URL(config.databaseUrl);
if (!(await isOpen(Number(dbUrl.port || 5432), dbUrl.hostname))) {
  console.error(`Database di ${dbUrl.host} tidak menyala. Jalankan "npm run db:local" lalu ulangi "npm run dev".`);
  process.exit(1);
}
if (await isOpen(config.port, config.host)) {
  console.error(`Port ${config.port} sudah dipakai. Tutup "npm run dev" yang masih berjalan di jendela lain.`);
  process.exit(1);
}

start('backend');
for (let i = 0; i < 60 && !(await isOpen(config.port, config.host)); i += 1) {
  await new Promise((r) => { setTimeout(r, 500); });
}
start('frontend');

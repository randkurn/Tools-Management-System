// Dev Windows/Linux: menyalakan cluster PostgreSQL lokal di .pgdata (port 5433).
// Pemakaian: npm run db:local -- start|stop|status|init
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = path.join(root, '.pgdata');
const bin = process.env.PG_BIN || (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin' : '');
const exe = (n) => (bin ? path.join(bin, process.platform === 'win32' ? `${n}.exe` : n) : n);
const cmd = process.argv[2] || 'start';
const run = (n, args) => spawnSync(exe(n), args, { stdio: 'inherit' }).status;

// Server diberi konsol tersembunyi sendiri, jadi Ctrl+C di terminal tidak ikut mematikannya.
// stdio harus 'ignore': bila diwariskan, Windows tetap memakai konsol terminal.
function startServer() {
  const quiet = { stdio: 'ignore', windowsHide: true };
  if (spawnSync(exe('pg_ctl'), ['-D', data, 'status'], quiet).status === 0) {
    console.log('Database sudah menyala di port 5433.');
    return 0;
  }
  const r = spawnSync(exe('pg_ctl'), ['-D', data, '-o', '-p 5433 -c listen_addresses=127.0.0.1', '-l', path.join(data, 'server.log'), 'start', '-w'], quiet);
  if (r.status === 0) console.log('Database menyala di port 5433.');
  else console.error(`Database gagal menyala${r.error ? ` (${r.error.message})` : ''}. Lihat .pgdata/server.log`);
  return r.status ?? 1;
}

if (cmd === 'init') {
  if (fs.existsSync(data)) { console.log('.pgdata sudah ada'); process.exit(0); }
  run('initdb', ['-D', data, '-U', 'tms_owner', '--auth=trust', '-E', 'UTF8', '--locale=C']);
  if (startServer() !== 0) process.exit(1);
  run('psql', ['-h', '127.0.0.1', '-p', '5433', '-U', 'tms_owner', '-d', 'postgres', '-c', "CREATE ROLE tms_app LOGIN PASSWORD 'tms_app_dev'"]);
  run('createdb', ['-h', '127.0.0.1', '-p', '5433', '-U', 'tms_owner', 'tms_db']);
  run('createdb', ['-h', '127.0.0.1', '-p', '5433', '-U', 'tms_owner', 'tms_test']);
} else if (cmd === 'start') {
  process.exit(startServer());
} else {
  process.exit(run('pg_ctl', ['-D', data, cmd]));
}

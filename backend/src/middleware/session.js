import session from 'express-session';
import connectPg from 'connect-pg-simple';
import pg from 'pg';
import { config } from '../config.js';

const PgStore = connectPg(session);
export const sessionPool = new pg.Pool({ connectionString: config.databaseUrl, max: 5, connectionTimeoutMillis: 5000 });
// Tanpa handler ini, koneksi idle yang diputus PostgreSQL (restart service) mematikan proses Node
sessionPool.on('error', (e) => console.error('[db] koneksi sesi terputus:', e.message));

export const sessionMw = session({
  store: new PgStore({ pool: sessionPool, tableName: 'session', createTableIfMissing: false, pruneSessionInterval: 15 * 60 }),
  name: 'tms.sid',
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: config.sessionIdleMinutes * 60_000,
  },
});

// Hapus semua sesi milik staf tertentu (dipakai saat akun dinonaktifkan)
export async function destroySessionsOf(staffId) {
  await sessionPool.query("DELETE FROM session WHERE sess->>'staffId' = $1", [staffId]);
}

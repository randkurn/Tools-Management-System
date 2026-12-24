import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { createApp } from './app.js';
import { config } from './config.js';
import { startScheduler } from './jobs/scheduler.js';
import { db } from './db/knex.js';

const app = createApp();
const tls = config.tlsCertFile && config.tlsKeyFile;
const server = tls
  ? https.createServer({ cert: fs.readFileSync(config.tlsCertFile), key: fs.readFileSync(config.tlsKeyFile) }, app)
  : http.createServer(app);
server.listen(config.port, config.host, async () => {
  console.log(`[tms] ${tls ? 'Aplikasi' : 'API'} berjalan di ${tls ? 'https' : 'http'}://127.0.0.1:${config.port} (${config.env})`);
  if (config.schedulerEnabled) await startScheduler();
});

async function shutdown() {
  server.close();
  await db.destroy();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

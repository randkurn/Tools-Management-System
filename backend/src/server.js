import { createApp } from './app.js';
import { config } from './config.js';
import { startScheduler } from './jobs/scheduler.js';
import { db } from './db/knex.js';

const app = createApp();
const server = app.listen(config.port, config.host, async () => {
  console.log(`[tms] API berjalan di http://127.0.0.1:${config.port} (${config.env})`);
  if (config.schedulerEnabled) await startScheduler();
});

async function shutdown() {
  server.close();
  await db.destroy();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

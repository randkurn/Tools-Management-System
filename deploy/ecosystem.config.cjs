// PM2: pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup  (NFR-07 auto-start)
// Satu instance saja: scheduler overdue berjalan di proses ini (advisory lock tetap mencegah eksekusi ganda).
module.exports = {
  apps: [
    {
      name: 'tms',
      script: 'backend/src/server.js',
      cwd: __dirname + '/..',
      instances: 1,
      exec_mode: 'fork',
      env: { NODE_ENV: 'production', TZ: 'UTC' },
      max_memory_restart: '400M',
      time: true,
    },
  ],
};

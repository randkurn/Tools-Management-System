import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { helmetMw, apiLimiter } from './middleware/security.js';
import { sessionMw } from './middleware/session.js';
import { csrfMw } from './middleware/csrf.js';
import { loadStaff } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';
import { health } from './lib/health.js';

// Urutan middleware Phase 3 Bab 3.3:
// helmet → rate limit → session → CSRF → authenticate → authorize(role) → validate → controller → service → audit
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use(helmetMw);
  // Sebelum rate limit dan sesi, supaya tetap menjawab saat database mati
  app.get('/api/health', health);
  app.use('/api', apiLimiter);
  // Hanya endpoint yang menerima foto yang boleh menerima body besar (foto 3 MB = 4 MB base64)
  app.use(['/api/tools', '/api/borrow', '/api/return'], express.json({ limit: '4200kb' }));
  app.use(express.json({ limit: '200kb' }));
  app.use('/api', sessionMw);
  app.use('/api', csrfMw);
  app.use('/api', loadStaff);
  app.use('/api', routes);
  app.use('/api', notFoundHandler);

  // Build frontend (produksi tanpa Nginx, atau untuk uji cepat). Di produksi Nginx melayani dist.
  if (fs.existsSync(path.join(config.frontendDist, 'index.html'))) {
    app.use(express.static(config.frontendDist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(config.frontendDist, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}

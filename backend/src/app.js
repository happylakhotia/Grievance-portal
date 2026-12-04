import cors from 'cors';
import express from 'express';
import { prisma } from './lib/prisma.js';
import { requireAuth } from './middleware/auth.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import grievanceRoutes from './routes/grievanceRoutes.js';
import reportsRoutes from './routes/reportsRoutes.js';
import { buildBootstrapPayload } from './services/bootstrapService.js';
import { runEscalationSweep } from './services/escalationService.js';

function buildCorsOrigin() {
  const raw = process.env.FRONTEND_ORIGIN;
  if (!raw || raw.trim() === '*') return true;
  const allowed = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowed.includes(origin)) return callback(null, true);
    if (origin.endsWith('.vercel.app') && process.env.ALLOW_VERCEL_PREVIEWS !== 'false') {
      return callback(null, true);
    }
    return callback(new Error(`CORS origin not allowed: ${origin}`));
  };
}

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: buildCorsOrigin(),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

  app.get('/', (_req, res) => {
    res.json({ ok: true, service: 'grievancehub-backend', health: '/api/health' });
  });

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ ok: true, service: 'grievancehub-backend', database: 'connected' });
    } catch (err) {
      res.status(503).json({
        ok: false,
        service: 'grievancehub-backend',
        database: 'disconnected',
        error: err.message,
      });
    }
  });

  // Vercel Cron / external trigger endpoint for atomic escalation sweeps
  app.get('/api/cron/escalate', async (req, res, next) => {
    try {
      if (
        process.env.CRON_SECRET &&
        req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`
      ) {
        return res.status(401).json({ error: 'Unauthorized cron trigger' });
      }
      const sweep = await runEscalationSweep();
      return res.json({ ok: true, sweep });
    } catch (err) {
      return next(err);
    }
  });

  app.get('/api/bootstrap', requireAuth, async (req, res, next) => {
    try {
      const bootstrap = await buildBootstrapPayload(req.user);
      return res.json(bootstrap);
    } catch (err) {
      return next(err);
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/grievances', grievanceRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/reports', reportsRoutes);

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal Server Error',
    });
  });

  return app;
}

export default createApp();

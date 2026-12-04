import cors from 'cors';
import express from 'express';
import { prisma } from './lib/prisma.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import grievanceRoutes from './routes/grievanceRoutes.js';
import reportsRoutes from './routes/reportsRoutes.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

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


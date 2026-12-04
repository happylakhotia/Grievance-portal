import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';
import { runEscalationSweep } from './services/escalationService.js';

const PORT = Number(process.env.PORT) || 5000;
const SWEEP_INTERVAL_MS = Number(process.env.ESCALATION_SWEEP_MS) || 15000;

const app = createApp();

async function start() {
  try {
    await prisma.$connect();
    // Run an immediate sweep on boot so missed deadlines during downtime escalate right away
    await runEscalationSweep().catch((err) =>
      console.error('[Startup Escalation Sweep Error]', err.message)
    );
  } catch (err) {
    console.warn('[Database Warning] Could not connect on boot:', err.message);
  }

  const timer = setInterval(() => {
    runEscalationSweep().catch((err) =>
      console.error('[Scheduled Escalation Sweep Error]', err.message)
    );
  }, SWEEP_INTERVAL_MS);

  const server = app.listen(PORT, () => {
    console.log(`GrievanceHub backend listening on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    clearInterval(timer);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();


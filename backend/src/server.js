import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';
import { runEscalationSweep } from './services/escalationService.js';

const PORT = Number(process.env.PORT) || 5000;
const SWEEP_INTERVAL_MS = Number(process.env.ESCALATION_SWEEP_MS) || 30000;

const app = createApp();
let sweepInFlight = false;

async function safeRunSweep(contextLabel) {
  if (sweepInFlight) return;
  sweepInFlight = true;
  try {
    await runEscalationSweep();
  } catch (err) {
    console.error(`[${contextLabel} Error]`, err.message);
  } finally {
    sweepInFlight = false;
  }
}

function start() {
  const server = app.listen(PORT, () => {
    console.log(`GrievanceHub backend listening on http://localhost:${PORT}`);
    // Run startup sweep right after server binds so port 5000 is ready immediately
    safeRunSweep('Startup Escalation Sweep');
  });

  const timer = setInterval(() => {
    safeRunSweep('Scheduled Escalation Sweep');
  }, SWEEP_INTERVAL_MS);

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

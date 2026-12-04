import { prisma } from '../lib/prisma.js';

export async function getSystemConfig(client = prisma) {
  let cfg = await client.systemConfig.findUnique({ where: { id: 'singleton' } });
  if (!cfg) {
    cfg = await client.systemConfig.create({
      data: { id: 'singleton', testClockIso: null, variantAMode: false },
    });
  }
  return cfg;
}

export async function getEffectiveNow(client = prisma) {
  const cfg = await getSystemConfig(client);
  return cfg.testClockIso ? new Date(cfg.testClockIso) : new Date();
}


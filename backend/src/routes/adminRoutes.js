import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getEffectiveNow, getSystemConfig } from '../services/clockService.js';
import { runEscalationSweep } from '../services/escalationService.js';

const router = Router();

router.get('/state', requireAuth, async (req, res, next) => {
  try {
    const [cfg, now, routingRules, holidays, leaves, officers, auditLogs] = await Promise.all([
      getSystemConfig(),
      getEffectiveNow(),
      prisma.routingRule.findMany({
        include: { l1Officer: true, l2Officer: true, l3Officer: true },
        orderBy: [{ packageCode: 'asc' }, { category: 'asc' }],
      }),
      prisma.holiday.findMany({ orderBy: { date: 'asc' } }),
      prisma.officerLeave.findMany({
        include: { officer: true, alternateOfficer: true },
        orderBy: { fromDate: 'desc' },
      }),
      prisma.user.findMany({
        where: { role: 'OFFICER' },
        orderBy: [{ level: 'asc' }, { name: 'asc' }],
      }),
      req.user.role === 'CONTRACTOR'
        ? Promise.resolve([])
        : prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    ]);

    res.json({
      nowIso: now.toISOString(),
      testClockIso: cfg.testClockIso,
      variantAMode: cfg.variantAMode,
      routingTable: routingRules.map((r) => ({
        id: r.id,
        packageCode: r.packageCode,
        category: r.category,
        l1OfficerId: r.l1OfficerId,
        l2OfficerId: r.l2OfficerId,
        l3OfficerId: r.l3OfficerId,
        l1: r.l1Officer.name,
        l2: r.l2Officer.name,
        l3: r.l3Officer.name,
      })),
      holidays,
      leaves: leaves.map((l) => ({
        id: l.id,
        officerId: l.officerId,
        officerName: l.officer.name,
        level: l.level,
        fromDate: l.fromDate,
        toDate: l.toDate,
        alternateOfficerId: l.alternateOfficerId,
        alternateOfficer: l.alternateOfficer.name,
        reason: l.reason,
      })),
      officers: officers.map((o) => ({ id: o.id, name: o.name, level: o.level })),
      auditLogs: auditLogs.map((a) => ({
        id: a.id,
        grievanceId: a.grievanceId || 'SYSTEM',
        actor: a.actorLabel,
        action: a.action,
        field: a.field,
        oldValue: a.oldValue,
        newValue: a.newValue,
        timestamp: a.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/clock', requireAuth, requireRole('ADMIN', 'OFFICER'), async (req, res, next) => {
  try {
    const { testClockIso, advanceHours } = req.body || {};
    let targetIso = testClockIso;

    if (typeof advanceHours === 'number') {
      const cur = await getEffectiveNow();
      targetIso = new Date(cur.getTime() + advanceHours * 3600 * 1000).toISOString();
    }

    await prisma.systemConfig.upsert({
      where: { id: 'singleton' },
      update: { testClockIso: targetIso ?? null },
      create: { id: 'singleton', testClockIso: targetIso ?? null, variantAMode: false },
    });

    const sweep = await runEscalationSweep();
    const now = await getEffectiveNow();

    res.json({
      nowIso: now.toISOString(),
      testClockIso: targetIso ?? null,
      sweep,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/config', requireAuth, requireRole('ADMIN', 'OFFICER'), async (req, res, next) => {
  try {
    const { variantAMode } = req.body || {};
    const updated = await prisma.systemConfig.upsert({
      where: { id: 'singleton' },
      update: { variantAMode: Boolean(variantAMode) },
      create: { id: 'singleton', variantAMode: Boolean(variantAMode) },
    });
    res.json({ variantAMode: updated.variantAMode });
  } catch (err) {
    next(err);
  }
});

router.put('/routing/:id', requireAuth, requireRole('ADMIN', 'OFFICER'), async (req, res, next) => {
  try {
    const { l1OfficerId, l2OfficerId, l3OfficerId } = req.body || {};
    const data = {};
    if (l1OfficerId) data.l1OfficerId = l1OfficerId;
    if (l2OfficerId) data.l2OfficerId = l2OfficerId;
    if (l3OfficerId) data.l3OfficerId = l3OfficerId;

    const updated = await prisma.routingRule.update({
      where: { id: req.params.id },
      data,
      include: { l1Officer: true, l2Officer: true, l3Officer: true },
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        actorLabel: req.user.name,
        action: 'Routing Rule Updated',
        field: `${updated.packageCode} / ${updated.category}`,
        oldValue: 'Previous assignment',
        newValue: `L1:${updated.l1Officer.name}, L2:${updated.l2Officer.name}, L3:${updated.l3Officer.name}`,
      },
    });

    res.json({ rule: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/holidays', requireAuth, requireRole('ADMIN', 'OFFICER'), async (req, res, next) => {
  try {
    const { date, name } = req.body || {};
    if (!date || !name) return res.status(400).json({ error: 'date and name are required' });
    const holiday = await prisma.holiday.upsert({
      where: { date },
      update: { name },
      create: { date, name },
    });
    res.status(201).json({ holiday });
  } catch (err) {
    next(err);
  }
});

router.delete('/holidays/:id', requireAuth, requireRole('ADMIN', 'OFFICER'), async (req, res, next) => {
  try {
    await prisma.holiday.delete({ where: { id: req.params.id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

router.post('/leaves', requireAuth, requireRole('ADMIN', 'OFFICER'), async (req, res, next) => {
  try {
    const { officerId, level, fromDate, toDate, alternateOfficerId, reason } = req.body || {};
    if (!officerId || !fromDate || !toDate || !alternateOfficerId) {
      return res.status(400).json({ error: 'Missing required leave fields' });
    }
    const leave = await prisma.officerLeave.create({
      data: {
        officerId,
        level: Number(level) || 1,
        fromDate,
        toDate,
        alternateOfficerId,
        reason: reason || 'Leave',
      },
      include: { officer: true, alternateOfficer: true },
    });
    res.status(201).json({ leave });
  } catch (err) {
    next(err);
  }
});

export default router;


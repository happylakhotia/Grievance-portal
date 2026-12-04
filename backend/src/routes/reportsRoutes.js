import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { getEffectiveNow } from '../services/clockService.js';
import { countWorkingDaysBetween } from '../utils/slaEngine.js';

const router = Router();

router.get('/summary', requireAuth, async (req, res, next) => {
  try {
    const where =
      req.user.role === 'CONTRACTOR'
        ? { contractorCompany: req.user.companyName || '' }
        : {};

    const [grievances, holidays, now] = await Promise.all([
      prisma.grievance.findMany({ where, include: { assignedOfficer: true } }),
      prisma.holiday.findMany(),
      getEffectiveNow(),
    ]);

    const openList = grievances.filter((g) => !['Closed', 'Resolved'].includes(g.status));
    const buckets = { '0–7': 0, '8–15': 0, '16–30': 0, '30+': 0 };
    for (const g of openList) {
      const d = countWorkingDaysBetween(g.submittedAt, now, holidays);
      if (d <= 7) buckets['0–7'] += 1;
      else if (d <= 15) buckets['8–15'] += 1;
      else if (d <= 30) buckets['16–30'] += 1;
      else buckets['30+'] += 1;
    }

    const resolvedList = grievances.filter((g) => g.resolvedAt);
    const avgResolutionWorkingDays =
      resolvedList.length > 0
        ? Number(
            (
              resolvedList.reduce(
                (acc, g) => acc + countWorkingDaysBetween(g.submittedAt, g.resolvedAt, holidays),
                0
              ) / resolvedList.length
            ).toFixed(1)
          )
        : 0;

    res.json({
      openCount: openList.length,
      buckets,
      avgResolutionWorkingDays,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/export', requireAuth, async (req, res, next) => {
  try {
    const where =
      req.user.role === 'CONTRACTOR'
        ? { contractorCompany: req.user.companyName || '' }
        : {};

    // Never selects internalNotes
    const grievances = await prisma.grievance.findMany({
      where,
      include: { assignedOfficer: true },
      orderBy: { submittedAt: 'desc' },
    });

    const headers = [
      'Grievance ID',
      'Company',
      'Package',
      'Category',
      'Subject',
      'Amount (INR)',
      'Level',
      'Assigned Officer',
      'Status',
      'Original Deadline',
      'Current Deadline',
    ];
    const rows = grievances.map((g) => [
      g.id,
      `"${g.contractorCompany}"`,
      g.packageCode,
      `"${g.category}"`,
      `"${g.subject.replace(/"/g, '""')}"`,
      g.amountInvolved ?? '',
      `Level ${g.currentLevel}`,
      `"${g.assignedOfficer?.name || ''}"`,
      g.status,
      g.originalDeadline.toISOString(),
      g.currentDeadline.toISOString(),
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="grievancehub_register.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const where =
      req.user.role === 'CONTRACTOR'
        ? {
            OR: [
              { recipientUserId: req.user.id },
              { recipientEmail: req.user.companyName || '' },
            ],
          }
        : {};

    const notifications = await prisma.notificationOutbox.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({
      notifications: notifications.map((n) => ({
        id: n.id,
        grievanceId: n.grievanceId,
        channel: n.channel,
        recipient: n.recipientEmail,
        recipientRole: n.recipientRole,
        title: n.title,
        body: n.body,
        read: n.read,
        timestamp: n.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    await prisma.notificationOutbox.update({
      where: { id: req.params.id },
      data: { read: true },
    });
    res.json({ read: true });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/read-all', requireAuth, async (req, res, next) => {
  try {
    const where =
      req.user.role === 'CONTRACTOR'
        ? {
            OR: [
              { recipientUserId: req.user.id },
              { recipientEmail: req.user.companyName || '' },
            ],
          }
        : {};
    await prisma.notificationOutbox.updateMany({ where, data: { read: true } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;


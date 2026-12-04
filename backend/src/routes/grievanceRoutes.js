import fs from 'fs';
import os from 'os';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { getEffectiveNow, getSystemConfig } from '../services/clockService.js';
import { resolveOfficerWithLeave, runEscalationSweep } from '../services/escalationService.js';
import { serializeGrievance } from '../utils/serializers.js';
import { addWorkingDaysIST, countWorkingDaysBetween, toISTParts } from '../utils/slaEngine.js';

const router = Router();
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const uploadDir = isServerless
  ? path.join(os.tmpdir(), 'grievancehub-uploads')
  : path.resolve(process.cwd(), 'uploads');
try {
  fs.mkdirSync(uploadDir, { recursive: true });
} catch {
  // Ignore if running in a read-only environment
}

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 15 * 1024 * 1024 },
});

const GRIEVANCE_INCLUDE_PUBLIC = {
  pkg: true,
  contractor: true,
  assignedOfficer: true,
  l1Officer: true,
  l2Officer: true,
  l3Officer: true,
  attachments: { where: { isInternal: false } },
  communications: { orderBy: { createdAt: 'asc' } },
  timeline: { orderBy: { timestamp: 'desc' } },
};

const GRIEVANCE_INCLUDE_OFFICER = {
  pkg: true,
  contractor: true,
  assignedOfficer: true,
  l1Officer: true,
  l2Officer: true,
  l3Officer: true,
  attachments: true,
  communications: { orderBy: { createdAt: 'asc' } },
  internalNotes: { orderBy: { createdAt: 'asc' } },
  timeline: { orderBy: { timestamp: 'desc' } },
};

function getIncludeForUser(user) {
  return user.role === 'CONTRACTOR' ? GRIEVANCE_INCLUDE_PUBLIC : GRIEVANCE_INCLUDE_OFFICER;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    if (process.env.VERCEL) {
      await runEscalationSweep();
    }
    const { role, companyName, level, packages, id: userId } = req.user;
    let where = {};

    if (role === 'CONTRACTOR') {
      where = { contractorCompany: companyName || '' };
    } else if (role === 'OFFICER') {
      if (level === 1) {
        where = {
          OR: [
            { l1OfficerId: userId },
            { assignedOfficerId: userId },
            { packageCode: { in: packages || [] } },
          ],
        };
      } else if (level === 2) {
        where = {
          OR: [{ currentLevel: { gte: 2 } }, { l2OfficerId: userId }],
        };
      }
    }

    const list = await prisma.grievance.findMany({
      where,
      include: getIncludeForUser(req.user),
      orderBy: { submittedAt: 'desc' },
    });

    res.json({
      grievances: list.map((g) => serializeGrievance(g, role)),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/check-duplicate', requireAuth, async (req, res, next) => {
  try {
    const { packageCode, category, subject = '' } = req.query;
    if (!packageCode || !category) {
      return res.json({ matches: [] });
    }
    const now = await getEffectiveNow();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
    const candidates = await prisma.grievance.findMany({
      where: {
        contractorCompany: req.user.companyName || undefined,
        packageCode: String(packageCode),
        category: String(category),
        submittedAt: { gte: thirtyDaysAgo },
      },
      orderBy: { submittedAt: 'desc' },
    });

    const words = String(subject)
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);

    const matches = candidates.filter((c) => {
      if (words.length === 0) return true;
      const lower = c.subject.toLowerCase();
      return words.some((w) => lower.includes(w));
    });

    res.json({
      matches: matches.map((m) => ({
        id: m.id,
        subject: m.subject,
        packageCode: m.packageCode,
        category: m.category,
        submittedAt: m.submittedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/attachments/:attId/download', requireAuth, async (req, res, next) => {
  try {
    const att = await prisma.attachment.findUnique({
      where: { id: req.params.attId },
      include: { grievance: true },
    });
    if (!att) return res.status(404).json({ error: 'Attachment not found' });

    if (req.user.role === 'CONTRACTOR') {
      if (att.isInternal) {
        return res.status(403).json({ error: 'Forbidden: internal attachments are restricted' });
      }
      if (att.grievance.contractorCompany !== req.user.companyName) {
        return res.status(403).json({ error: 'Forbidden: cross-company access denied' });
      }
    }

    if (!fs.existsSync(att.storagePath)) {
      return res.status(404).json({ error: 'File content not available on disk' });
    }
    return res.download(att.storagePath, att.filename);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const g = await prisma.grievance.findUnique({
      where: { id: req.params.id },
      include: getIncludeForUser(req.user),
    });

    if (!g) {
      return res.status(404).json({ error: 'Grievance not found' });
    }

    if (req.user.role === 'CONTRACTOR' && g.contractorCompany !== req.user.companyName) {
      return res.status(403).json({ error: 'Forbidden: cannot access another company grievance' });
    }

    return res.json({ grievance: serializeGrievance(g, req.user.role) });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireRole('CONTRACTOR', 'ADMIN'), async (req, res, next) => {
  try {
    const {
      packageCode,
      category,
      subject,
      description,
      amountInvolved,
      relatedRef,
      linkedParentId,
      attachments = [],
    } = req.body || {};

    if (!packageCode || !category || !subject || !description) {
      return res.status(400).json({ error: 'packageCode, category, subject, and description are required' });
    }

    const now = await getEffectiveNow();
    const cfg = await getSystemConfig();
    const holidays = await prisma.holiday.findMany();

    const rule = await prisma.routingRule.findUnique({
      where: { packageCode_category: { packageCode, category } },
    });
    if (!rule) {
      return res.status(400).json({ error: 'No routing rule configured for this package & category' });
    }

    const numAmount =
      amountInvolved !== null && amountInvolved !== undefined && amountInvolved !== ''
        ? Number(amountInvolved)
        : null;

    const startLevel = cfg.variantAMode && numAmount && numAmount > 2500000 ? 2 : 1;
    const baseOfficerId = startLevel === 2 ? rule.l2OfficerId : rule.l1OfficerId;
    const { assignedOfficerId, assignedOfficerName, onLeaveOriginalName } =
      await resolveOfficerWithLeave(prisma, baseOfficerId, startLevel, now);

    const ackDeadline = addWorkingDaysIST(now, 2, holidays);
    const resolveDays = startLevel === 2 ? 5 : 7;
    const deadline = addWorkingDaysIST(now, resolveDays, holidays);

    const detail = onLeaveOriginalName
      ? `Filed by ${req.user.companyName}; routed to ${assignedOfficerName} (alternate for ${onLeaveOriginalName} on leave)`
      : `Filed by ${req.user.companyName}; assigned to Level ${startLevel} (${assignedOfficerName})`;

    const year = toISTParts(now).year;
    let created = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        created = await prisma.$transaction(async (tx) => {
          const existing = await tx.grievance.findMany({ select: { id: true } });
          let maxNum = 0;
          for (const row of existing) {
            const match = /^GRV-\d{4}-(\d+)$/.exec(row.id);
            if (match) {
              const num = Number(match[1]);
              if (num > maxNum) maxNum = num;
            }
          }
          const id = `GRV-${year}-${String(maxNum + 1).padStart(4, '0')}`;

          const g = await tx.grievance.create({
            data: {
              id,
              packageCode,
              category,
              subject,
              description,
              amountInvolved: numAmount,
              relatedRef: relatedRef || null,
              contractorId: req.user.id,
              contractorCompany: req.user.companyName || 'APCO Infratech Pvt. Ltd.',
              l1OfficerId: rule.l1OfficerId,
              l2OfficerId: rule.l2OfficerId,
              l3OfficerId: rule.l3OfficerId,
              currentLevel: startLevel,
              assignedOfficerId,
              status: 'Submitted',
              submittedAt: now,
              ackDeadline,
              originalDeadline: deadline,
              currentDeadline: deadline,
              linkedParentId: linkedParentId || null,
              attachments: {
                create: attachments.map((a) => ({
                  uploadedById: req.user.id,
                  filename: a.name || 'Attachment.pdf',
                  storagePath: a.storagePath || '',
                  mimeType: a.mimeType || 'application/pdf',
                  sizeBytes: a.sizeBytes || 102400,
                  isInternal: false,
                })),
              },
              timeline: {
                create: {
                  status: 'Submitted',
                  detail,
                  actor: req.user.name,
                  timestamp: now,
                },
              },
            },
            include: getIncludeForUser(req.user),
          });

          await tx.auditLog.create({
            data: {
              grievanceId: g.id,
              actorId: req.user.id,
              actorLabel: req.user.name,
              action: 'Grievance Raised',
              field: 'status',
              oldValue: '—',
              newValue: `Submitted (Level ${startLevel})`,
              createdAt: now,
            },
          });

          await tx.notificationOutbox.create({
            data: {
              grievanceId: g.id,
              recipientUserId: assignedOfficerId,
              recipientEmail: assignedOfficerName,
              recipientRole: 'OFFICER',
              title: `New Grievance Assigned — ${g.id}`,
              body: `${subject} (${packageCode} • ${category}).`,
              createdAt: now,
            },
          });

          return g;
        });
        break;
      } catch (txErr) {
        if (txErr?.code === 'P2002' && attempt < 2) {
          continue;
        }
        throw txErr;
      }
    }

    res.status(201).json({ grievance: serializeGrievance(created, req.user.role) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/acknowledge', requireAuth, requireRole('OFFICER', 'ADMIN'), async (req, res, next) => {
  try {
    const now = await getEffectiveNow();
    const g = await prisma.grievance.findUnique({ where: { id: req.params.id } });
    if (!g) return res.status(404).json({ error: 'Grievance not found' });

    const updated = await prisma.$transaction(async (tx) => {
      const upd = await tx.grievance.update({
        where: { id: g.id },
        data: { status: 'Acknowledged', acknowledgedAt: now },
        include: GRIEVANCE_INCLUDE_OFFICER,
      });
      await tx.timelineEvent.create({
        data: {
          grievanceId: g.id,
          status: 'Acknowledged',
          detail: `Acknowledged by ${req.user.name}`,
          actor: req.user.name,
          timestamp: now,
        },
      });
      await tx.auditLog.create({
        data: {
          grievanceId: g.id,
          actorId: req.user.id,
          actorLabel: req.user.name,
          action: 'Status Changed',
          field: 'status',
          oldValue: g.status,
          newValue: 'Acknowledged',
          createdAt: now,
        },
      });
      await tx.notificationOutbox.create({
        data: {
          grievanceId: g.id,
          recipientUserId: g.contractorId,
          recipientEmail: g.contractorCompany,
          recipientRole: 'CONTRACTOR',
          title: `Grievance Acknowledged — ${g.id}`,
          body: `${req.user.name} acknowledged ${g.id}.`,
          createdAt: now,
        },
      });
      return upd;
    });

    res.json({ grievance: serializeGrievance(updated, req.user.role) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/start-review', requireAuth, requireRole('OFFICER', 'ADMIN'), async (req, res, next) => {
  try {
    const now = await getEffectiveNow();
    const g = await prisma.grievance.findUnique({ where: { id: req.params.id } });
    if (!g) return res.status(404).json({ error: 'Grievance not found' });

    const updated = await prisma.$transaction(async (tx) => {
      const upd = await tx.grievance.update({
        where: { id: g.id },
        data: { status: 'UnderReview' },
        include: GRIEVANCE_INCLUDE_OFFICER,
      });
      await tx.timelineEvent.create({
        data: {
          grievanceId: g.id,
          status: 'Under Review',
          detail: `Review started by ${req.user.name}`,
          actor: req.user.name,
          timestamp: now,
        },
      });
      await tx.auditLog.create({
        data: {
          grievanceId: g.id,
          actorId: req.user.id,
          actorLabel: req.user.name,
          action: 'Status Changed',
          field: 'status',
          oldValue: g.status,
          newValue: 'Under Review',
          createdAt: now,
        },
      });
      return upd;
    });

    res.json({ grievance: serializeGrievance(updated, req.user.role) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/request-info', requireAuth, requireRole('OFFICER', 'ADMIN'), async (req, res, next) => {
  try {
    const { message } = req.body || {};
    if (!message?.trim()) {
      return res.status(400).json({ error: 'Clarification message is required' });
    }
    const now = await getEffectiveNow();
    const g = await prisma.grievance.findUnique({ where: { id: req.params.id } });
    if (!g) return res.status(404).json({ error: 'Grievance not found' });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.communication.create({
        data: {
          grievanceId: g.id,
          authorId: req.user.id,
          authorLabel: `${req.user.name} (${req.user.designation})`,
          message: message.trim(),
          type: 'info_request',
          createdAt: now,
        },
      });
      await tx.timelineEvent.create({
        data: {
          grievanceId: g.id,
          status: 'Awaiting Contractor',
          detail: 'Clarification requested; SLA clock paused',
          actor: req.user.name,
          timestamp: now,
        },
      });
      await tx.auditLog.create({
        data: {
          grievanceId: g.id,
          actorId: req.user.id,
          actorLabel: req.user.name,
          action: 'Clock Paused',
          field: 'status',
          oldValue: g.status,
          newValue: 'Awaiting Contractor',
          createdAt: now,
        },
      });
      await tx.notificationOutbox.create({
        data: {
          grievanceId: g.id,
          recipientUserId: g.contractorId,
          recipientEmail: g.contractorCompany,
          recipientRole: 'CONTRACTOR',
          title: `Clarification Requested — ${g.id}`,
          body: message.trim(),
          createdAt: now,
        },
      });
      return tx.grievance.update({
        where: { id: g.id },
        data: { status: 'AwaitingContractor', pausedAt: now },
        include: GRIEVANCE_INCLUDE_OFFICER,
      });
    });

    res.json({ grievance: serializeGrievance(updated, req.user.role) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/reply', requireAuth, requireRole('CONTRACTOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { message, attachmentName } = req.body || {};
    if (!message?.trim()) {
      return res.status(400).json({ error: 'Reply message is required' });
    }
    const now = await getEffectiveNow();
    const holidays = await prisma.holiday.findMany();
    const g = await prisma.grievance.findUnique({ where: { id: req.params.id } });
    if (!g) return res.status(404).json({ error: 'Grievance not found' });

    if (req.user.role === 'CONTRACTOR' && g.contractorCompany !== req.user.companyName) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const pausedDays = g.pausedAt
      ? countWorkingDaysBetween(g.pausedAt, now, holidays)
      : 0;
    const shiftedDeadline = addWorkingDaysIST(g.currentDeadline, pausedDays, holidays, {
      preserveTime: true,
    });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.communication.create({
        data: {
          grievanceId: g.id,
          authorId: req.user.id,
          authorLabel: `${req.user.name} (Contractor)`,
          message: message.trim(),
          type: 'contractor_reply',
          createdAt: now,
        },
      });
      if (attachmentName) {
        await tx.attachment.create({
          data: {
            grievanceId: g.id,
            uploadedById: req.user.id,
            filename: attachmentName,
            storagePath: '',
            mimeType: 'application/pdf',
            sizeBytes: 102400,
            isInternal: false,
            createdAt: now,
          },
        });
      }
      await tx.timelineEvent.create({
        data: {
          grievanceId: g.id,
          status: 'Under Review',
          detail: `Contractor replied; SLA resumed (+${pausedDays} working day${pausedDays === 1 ? '' : 's'})`,
          actor: req.user.name,
          timestamp: now,
        },
      });
      await tx.auditLog.create({
        data: {
          grievanceId: g.id,
          actorId: req.user.id,
          actorLabel: req.user.name,
          action: 'Clock Resumed',
          field: 'currentDeadline',
          oldValue: g.currentDeadline.toISOString(),
          newValue: shiftedDeadline.toISOString(),
          createdAt: now,
        },
      });
      await tx.notificationOutbox.create({
        data: {
          grievanceId: g.id,
          recipientUserId: g.assignedOfficerId,
          recipientEmail: 'Assigned Officer',
          recipientRole: 'OFFICER',
          title: `Contractor Replied — ${g.id}`,
          body: `Contractor submitted clarification. Deadline moved by ${pausedDays} working day(s).`,
          createdAt: now,
        },
      });

      return tx.grievance.update({
        where: { id: g.id },
        data: {
          status: 'UnderReview',
          pausedAt: null,
          pausedWorkingDays: g.pausedWorkingDays + pausedDays,
          currentDeadline: shiftedDeadline,
        },
        include: getIncludeForUser(req.user),
      });
    });

    res.json({ grievance: serializeGrievance(updated, req.user.role) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/resolve', requireAuth, requireRole('OFFICER', 'ADMIN'), async (req, res, next) => {
  try {
    const { reply } = req.body || {};
    if (!reply?.trim()) {
      return res.status(400).json({ error: 'Resolution reply is required' });
    }
    const now = await getEffectiveNow();
    const holidays = await prisma.holiday.findMany();
    const autoCloseDeadline = addWorkingDaysIST(now, 10, holidays);
    const g = await prisma.grievance.findUnique({ where: { id: req.params.id } });
    if (!g) return res.status(404).json({ error: 'Grievance not found' });

    const updated = await prisma.$transaction(async (tx) => {
      await tx.communication.create({
        data: {
          grievanceId: g.id,
          authorId: req.user.id,
          authorLabel: `${req.user.name} (${req.user.designation})`,
          message: reply.trim(),
          type: 'resolution',
          createdAt: now,
        },
      });
      await tx.timelineEvent.create({
        data: {
          grievanceId: g.id,
          status: 'Resolved',
          detail: 'Official resolution issued; auto-closes in 10 working days if uncontested',
          actor: req.user.name,
          timestamp: now,
        },
      });
      await tx.auditLog.create({
        data: {
          grievanceId: g.id,
          actorId: req.user.id,
          actorLabel: req.user.name,
          action: 'Resolved',
          field: 'status',
          oldValue: g.status,
          newValue: 'Resolved',
          createdAt: now,
        },
      });
      await tx.notificationOutbox.create({
        data: {
          grievanceId: g.id,
          recipientUserId: g.contractorId,
          recipientEmail: g.contractorCompany,
          recipientRole: 'CONTRACTOR',
          title: `Grievance Resolved — ${g.id}`,
          body: reply.trim(),
          createdAt: now,
        },
      });

      return tx.grievance.update({
        where: { id: g.id },
        data: {
          status: 'Resolved',
          resolvedAt: now,
          autoCloseDeadline,
          resolutionReply: reply.trim(),
        },
        include: GRIEVANCE_INCLUDE_OFFICER,
      });
    });

    res.json({ grievance: serializeGrievance(updated, req.user.role) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/accept', requireAuth, requireRole('CONTRACTOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { rating = 5 } = req.body || {};
    const now = await getEffectiveNow();
    const g = await prisma.grievance.findUnique({ where: { id: req.params.id } });
    if (!g) return res.status(404).json({ error: 'Grievance not found' });
    if (req.user.role === 'CONTRACTOR' && g.contractorCompany !== req.user.companyName) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.timelineEvent.create({
        data: {
          grievanceId: g.id,
          status: 'Closed',
          detail: `Contractor accepted resolution (Rating: ${rating}/5)`,
          actor: req.user.name,
          timestamp: now,
        },
      });
      await tx.auditLog.create({
        data: {
          grievanceId: g.id,
          actorId: req.user.id,
          actorLabel: req.user.name,
          action: 'Closed',
          field: 'status',
          oldValue: g.status,
          newValue: 'Closed',
          createdAt: now,
        },
      });
      return tx.grievance.update({
        where: { id: g.id },
        data: { status: 'Closed', closedAt: now, rating: Number(rating) },
        include: getIncludeForUser(req.user),
      });
    });

    res.json({ grievance: serializeGrievance(updated, req.user.role) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/reopen', requireAuth, requireRole('CONTRACTOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { reason = 'Resolution disputed by contractor' } = req.body || {};
    const now = await getEffectiveNow();
    const holidays = await prisma.holiday.findMany();
    const g = await prisma.grievance.findUnique({ where: { id: req.params.id } });
    if (!g) return res.status(404).json({ error: 'Grievance not found' });
    if (req.user.role === 'CONTRACTOR' && g.contractorCompany !== req.user.companyName) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (g.resolvedAt) {
      const daysSinceResolved = countWorkingDaysBetween(g.resolvedAt, now, holidays);
      if (daysSinceResolved > 10) {
        return res.status(400).json({ error: 'Reopen window (10 days) has expired' });
      }
    }

    const nextDeadline = addWorkingDaysIST(now, g.currentLevel === 1 ? 7 : 5, holidays);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.communication.create({
        data: {
          grievanceId: g.id,
          authorId: req.user.id,
          authorLabel: `${req.user.name} (Contractor)`,
          message: `Dispute / Reopen Reason: ${reason}`,
          type: 'reopen',
          createdAt: now,
        },
      });
      await tx.timelineEvent.create({
        data: {
          grievanceId: g.id,
          status: 'Reopened',
          detail: reason,
          actor: req.user.name,
          timestamp: now,
        },
      });
      await tx.auditLog.create({
        data: {
          grievanceId: g.id,
          actorId: req.user.id,
          actorLabel: req.user.name,
          action: 'Reopened',
          field: 'status',
          oldValue: g.status,
          newValue: 'Reopened',
          createdAt: now,
        },
      });
      return tx.grievance.update({
        where: { id: g.id },
        data: {
          status: 'Reopened',
          reopenCount: g.reopenCount + 1,
          currentDeadline: nextDeadline,
        },
        include: getIncludeForUser(req.user),
      });
    });

    res.json({ grievance: serializeGrievance(updated, req.user.role) });
  } catch (err) {
    next(err);
  }
});

// STRICTLY OFFICER / ADMIN ONLY
router.get('/:id/internal-notes', requireAuth, requireRole('OFFICER', 'ADMIN'), async (req, res, next) => {
  try {
    const notes = await prisma.internalNote.findMany({
      where: { grievanceId: req.params.id },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ internalNotes: notes });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/internal-notes', requireAuth, requireRole('OFFICER', 'ADMIN'), async (req, res, next) => {
  try {
    const { text, attachmentName } = req.body || {};
    if (!text?.trim()) {
      return res.status(400).json({ error: 'Internal note text is required' });
    }
    const now = await getEffectiveNow();
    const g = await prisma.grievance.findUnique({ where: { id: req.params.id } });
    if (!g) return res.status(404).json({ error: 'Grievance not found' });

    const note = await prisma.$transaction(async (tx) => {
      const created = await tx.internalNote.create({
        data: {
          grievanceId: g.id,
          authorId: req.user.id,
          authorLabel: `${req.user.name} (${req.user.level ? `L${req.user.level}` : 'Admin'})`,
          text: text.trim(),
          attachmentName: attachmentName || null,
          createdAt: now,
        },
      });
      await tx.auditLog.create({
        data: {
          grievanceId: g.id,
          actorId: req.user.id,
          actorLabel: req.user.name,
          action: 'Internal Note Added',
          field: 'internalNotes',
          oldValue: '—',
          newValue: 'Private note recorded',
          createdAt: now,
        },
      });
      return created;
    });

    const refreshed = await prisma.grievance.findUnique({
      where: { id: g.id },
      include: GRIEVANCE_INCLUDE_OFFICER,
    });

    res.status(201).json({
      note,
      grievance: serializeGrievance(refreshed, req.user.role),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/attachments', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    const isInternal = req.body?.isInternal === 'true' || req.body?.isInternal === true;
    if (isInternal && req.user.role === 'CONTRACTOR') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'File is required' });
    }
    const att = await prisma.attachment.create({
      data: {
        grievanceId: req.params.id,
        uploadedById: req.user.id,
        filename: req.file.originalname,
        storagePath: req.file.path,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        isInternal,
      },
    });
    res.status(201).json({ attachment: att });
  } catch (err) {
    next(err);
  }
});

export default router;


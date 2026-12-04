import { prisma } from '../lib/prisma.js';
import { addWorkingDaysIST, formatISTDateTime, toISTParts } from '../utils/slaEngine.js';
import { getEffectiveNow } from './clockService.js';

export async function resolveOfficerWithLeave(client, officerId, level, atDate) {
  const dayStr = toISTParts(atDate).isoDate;
  const leave = await client.officerLeave.findFirst({
    where: {
      officerId,
      level,
      fromDate: { lte: dayStr },
      toDate: { gte: dayStr },
    },
    include: {
      officer: true,
      alternateOfficer: true,
    },
  });

  if (leave) {
    return {
      assignedOfficerId: leave.alternateOfficerId,
      assignedOfficerName: leave.alternateOfficer.name,
      onLeaveOriginalName: leave.officer.name,
    };
  }

  const officer = await client.user.findUnique({ where: { id: officerId } });
  return {
    assignedOfficerId: officerId,
    assignedOfficerName: officer?.name || 'Officer',
    onLeaveOriginalName: null,
  };
}

/**
 * Atomic, idempotent escalation sweep.
 * Safe to run on startup, on a timer, and across multiple concurrent server processes.
 */
export async function runEscalationSweep(client = prisma, overrideNow = null) {
  const now = overrideNow ? new Date(overrideNow) : await getEffectiveNow(client);
  const holidays = await client.holiday.findMany();
  const results = { escalated: [], breached: [], autoClosed: [] };

  // 1. Auto-close Resolved grievances past 10 working days
  const resolvedCandidates = await client.grievance.findMany({
    where: {
      status: 'Resolved',
      autoCloseDeadline: { lte: now },
    },
  });

  for (const g of resolvedCandidates) {
    const didUpdate = await client.$transaction(
      async (tx) => {
        const upd = await tx.grievance.updateMany({
          where: { id: g.id, status: 'Resolved' },
          data: { status: 'Closed', closedAt: now },
        });
        if (upd.count !== 1) return false;

        await Promise.all([
          tx.timelineEvent.create({
            data: {
              grievanceId: g.id,
              status: 'Closed',
              detail: 'Auto-closed after 10 working days without contractor reply',
              actor: 'System SLA Engine',
              timestamp: now,
            },
          }),
          tx.auditLog.create({
            data: {
              grievanceId: g.id,
              actorLabel: 'System SLA Engine',
              action: 'Auto-Closed',
              field: 'status',
              oldValue: 'Resolved',
              newValue: 'Closed',
              createdAt: now,
            },
          }),
          tx.notificationOutbox.create({
            data: {
              grievanceId: g.id,
              channel: 'In-App & Email',
              recipientUserId: g.contractorId,
              recipientEmail: g.contractorCompany,
              recipientRole: 'CONTRACTOR',
              title: `Auto-Closed — ${g.id}`,
              body: 'Resolved grievance closed automatically after 10 working days without dispute.',
              createdAt: now,
            },
          }),
        ]);
        return true;
      },
      { maxWait: 10000, timeout: 20000 }
    );
    if (didUpdate) results.autoClosed.push(g.id);
  }

  // 2. Escalate active grievances whose currentDeadline has passed
  // Loop handles multi-step jumps (e.g. +14 days) cleanly, one atomic level transition at a time
  let keepChecking = true;
  let guard = 0;

  while (keepChecking && guard < 4) {
    guard += 1;
    const dueCandidates = await client.grievance.findMany({
      where: {
        status: { in: ['Submitted', 'Acknowledged', 'UnderReview', 'Reopened'] },
        currentDeadline: { lt: now },
      },
    });

    if (dueCandidates.length === 0) {
      keepChecking = false;
      break;
    }

    let anyTransition = false;
    for (const g of dueCandidates) {
      if (g.currentLevel < 3) {
        const nextLevel = g.currentLevel + 1;
        const baseOfficerId = nextLevel === 2 ? g.l2OfficerId : g.l3OfficerId;
        const { assignedOfficerId, assignedOfficerName, onLeaveOriginalName } =
          await resolveOfficerWithLeave(client, baseOfficerId, nextLevel, g.currentDeadline);

        const nextDeadline = addWorkingDaysIST(g.currentDeadline, 5, holidays);
        const officerNote = onLeaveOriginalName
          ? `${assignedOfficerName} (alternate for ${onLeaveOriginalName} on leave)`
          : assignedOfficerName;

        const transitioned = await client.$transaction(
          async (tx) => {
            // Atomic compare-and-swap ensures two server copies never double-escalate
            const upd = await tx.grievance.updateMany({
              where: {
                id: g.id,
                currentLevel: g.currentLevel,
                status: g.status,
                currentDeadline: g.currentDeadline,
              },
              data: {
                currentLevel: nextLevel,
                assignedOfficerId,
                currentDeadline: nextDeadline,
              },
            });

            if (upd.count !== 1) return false;

            await Promise.all([
              tx.timelineEvent.create({
                data: {
                  grievanceId: g.id,
                  status: `Escalated to Level ${nextLevel}`,
                  detail: `Level ${g.currentLevel} deadline elapsed — auto-escalated to ${officerNote}`,
                  actor: 'System SLA Engine',
                  timestamp: now,
                },
              }),
              tx.auditLog.create({
                data: {
                  grievanceId: g.id,
                  actorLabel: 'System SLA Engine',
                  action: 'Auto-Escalation',
                  field: 'currentLevel',
                  oldValue: `Level ${g.currentLevel}`,
                  newValue: `Level ${nextLevel}`,
                  createdAt: now,
                },
              }),
              tx.notificationOutbox.create({
                data: {
                  grievanceId: g.id,
                  channel: 'Email & In-App',
                  recipientUserId: assignedOfficerId,
                  recipientEmail: assignedOfficerName,
                  recipientRole: 'OFFICER',
                  title: `Auto-Escalated to Level ${nextLevel} — ${g.id}`,
                  body: `Deadline passed at Level ${g.currentLevel}. Escalated to ${officerNote}. New deadline: ${formatISTDateTime(nextDeadline)}.`,
                  createdAt: now,
                },
              }),
            ]);

            return true;
          },
          { maxWait: 10000, timeout: 20000 }
        );

        if (transitioned) {
          anyTransition = true;
          results.escalated.push({ id: g.id, toLevel: nextLevel });
        }
      } else {
        // Level 3 deadline missed -> Breached
        const transitioned = await client.$transaction(
          async (tx) => {
            const upd = await tx.grievance.updateMany({
              where: {
                id: g.id,
                currentLevel: 3,
                status: g.status,
                currentDeadline: g.currentDeadline,
              },
              data: { status: 'Breached' },
            });

            if (upd.count !== 1) return false;

            await Promise.all([
              tx.timelineEvent.create({
                data: {
                  grievanceId: g.id,
                  status: 'Breached',
                  detail: 'Level 3 SLA deadline elapsed — marked Breached',
                  actor: 'System SLA Engine',
                  timestamp: now,
                },
              }),
              tx.auditLog.create({
                data: {
                  grievanceId: g.id,
                  actorLabel: 'System SLA Engine',
                  action: 'SLA Breach',
                  field: 'status',
                  oldValue: g.status,
                  newValue: 'Breached',
                  createdAt: now,
                },
              }),
              tx.notificationOutbox.create({
                data: {
                  grievanceId: g.id,
                  channel: 'Email & In-App',
                  recipientUserId: g.assignedOfficerId,
                  recipientEmail: 'Head Office / Escalation Alert',
                  recipientRole: 'OFFICER',
                  title: `SLA Breached at Level 3 — ${g.id}`,
                  body: `Level 3 deadline elapsed without resolution. Grievance marked Breached.`,
                  createdAt: now,
                },
              }),
            ]);

            return true;
          },
          { maxWait: 10000, timeout: 20000 }
        );

        if (transitioned) {
          anyTransition = true;
          results.breached.push(g.id);
        }
      }
    }

    if (!anyTransition) {
      keepChecking = false;
    }
  }

  return results;
}


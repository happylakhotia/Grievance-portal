import { prisma } from '../lib/prisma.js';
import { serializeGrievance } from '../utils/serializers.js';
import { getSystemConfig } from './clockService.js';
import { runEscalationSweep } from './escalationService.js';

export const GRIEVANCE_INCLUDE_PUBLIC = {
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

export const GRIEVANCE_INCLUDE_OFFICER = {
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

export function getIncludeForUser(user) {
  return user.role === 'CONTRACTOR' ? GRIEVANCE_INCLUDE_PUBLIC : GRIEVANCE_INCLUDE_OFFICER;
}

let lastSweepAt = 0;
const SWEEP_THROTTLE_MS = 30000;

let refCache = null;
let refCacheTs = 0;
let refCachePromise = null;
const REF_CACHE_TTL_MS = 30000;

export function invalidateReferenceCache() {
  refCache = null;
  refCacheTs = 0;
  refCachePromise = null;
}

async function getCachedReferenceData() {
  if (refCache && Date.now() - refCacheTs < REF_CACHE_TTL_MS) {
    return refCache;
  }
  if (refCachePromise) {
    return refCachePromise;
  }
  refCachePromise = (async () => {
    try {
      const [cfg, holidays, routingRules, leaves, officers] = await Promise.all([
        getSystemConfig(),
        prisma.holiday.findMany({ orderBy: { date: 'asc' } }),
        prisma.routingRule.findMany({
          relationLoadStrategy: 'join',
          include: { l1Officer: true, l2Officer: true, l3Officer: true },
          orderBy: [{ packageCode: 'asc' }, { category: 'asc' }],
        }),
        prisma.officerLeave.findMany({
          relationLoadStrategy: 'join',
          include: { officer: true, alternateOfficer: true },
          orderBy: { fromDate: 'desc' },
        }),
        prisma.user.findMany({
          where: { role: 'OFFICER' },
          orderBy: [{ level: 'asc' }, { name: 'asc' }],
        }),
      ]);
      refCache = { cfg, holidays, routingRules, leaves, officers };
      refCacheTs = Date.now();
      return refCache;
    } finally {
      refCachePromise = null;
    }
  })();
  return refCachePromise;
}

export async function maybeRunServerlessSweep(force = false) {
  if (!process.env.VERCEL && !force) return;
  const now = Date.now();
  if (!force && now - lastSweepAt < SWEEP_THROTTLE_MS) return;
  lastSweepAt = now;
  await runEscalationSweep();
}

export async function getScopedGrievancesForUser(user) {
  const { role, companyName, level, packages, id: userId } = user;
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
    relationLoadStrategy: 'join',
    where,
    include: getIncludeForUser(user),
    orderBy: { submittedAt: 'desc' },
  });

  return list.map((g) => serializeGrievance(g, role));
}

export async function getAdminStateForUser(user) {
  const isContractor = user.role === 'CONTRACTOR';
  const [refs, auditLogs] = await Promise.all([
    getCachedReferenceData(),
    isContractor
      ? Promise.resolve([])
      : prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
  ]);

  const { cfg, holidays } = refs;
  const routingRules = isContractor ? [] : refs.routingRules;
  const leaves = isContractor ? [] : refs.leaves;
  const officers = isContractor ? [] : refs.officers;

  const now = cfg.testClockIso ? new Date(cfg.testClockIso) : new Date();

  return {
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
  };
}

export async function getNotificationsForUser(user) {
  const where =
    user.role === 'CONTRACTOR'
      ? {
          OR: [
            { recipientUserId: user.id },
            { recipientEmail: user.companyName || '' },
          ],
        }
      : {};

  const notifications = await prisma.notificationOutbox.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return notifications.map((n) => ({
    id: n.id,
    grievanceId: n.grievanceId,
    channel: n.channel,
    recipient: n.recipientEmail,
    recipientRole: n.recipientRole,
    title: n.title,
    body: n.body,
    read: n.read,
    timestamp: n.createdAt,
  }));
}

export async function buildBootstrapPayload(user) {
  await maybeRunServerlessSweep();
  const [grievances, adminState, notifications] = await Promise.all([
    getScopedGrievancesForUser(user),
    getAdminStateForUser(user),
    getNotificationsForUser(user),
  ]);
  return {
    grievances,
    adminState,
    notifications,
  };
}

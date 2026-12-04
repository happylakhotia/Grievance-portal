import { getStatusLabel } from './slaEngine.js';

export function serializeUser(u) {
  if (!u) return null;
  let frontendRole = 'contractor';
  if (u.role === 'ADMIN') frontendRole = 'admin';
  else if (u.role === 'OFFICER') frontendRole = `officer_l${u.level || 1}`;

  return {
    id: u.id,
    email: u.email,
    name: u.name,
    initials: u.initials,
    role: frontendRole,
    dbRole: u.role,
    level: u.level,
    company: u.companyName,
    designation: u.designation,
    roleLabel:
      u.role === 'CONTRACTOR'
        ? `Contractor • ${u.companyName?.split(' ')[0] || 'Vendor'}`
        : u.role === 'ADMIN'
        ? 'Portal Administrator'
        : `L${u.level} ${u.level === 1 ? 'Package Engineer' : u.level === 2 ? 'Project Director' : 'Chief Engineer'}`,
    packages: u.packages,
  };
}

/**
 * Serializes a grievance strictly according to the caller's role.
 * NEVER leaks internalNotes or internal attachments to CONTRACTOR users.
 */
export function serializeGrievance(g, viewerRole) {
  const isContractor = viewerRole === 'CONTRACTOR';
  const publicAttachments = (g.attachments || [])
    .filter((a) => (isContractor ? !a.isInternal : true))
    .map((a) => ({
      id: a.id,
      name: a.filename,
      size: `${Math.max(1, Math.round(a.sizeBytes / 1024))} KB`,
      type: a.mimeType?.includes('pdf') ? 'pdf' : a.mimeType?.includes('image') ? 'image' : 'doc',
      isInternal: isContractor ? undefined : a.isInternal,
    }));

  const base = {
    id: g.id,
    subject: g.subject,
    shortSubject: g.subject.length > 48 ? `${g.subject.slice(0, 48)}...` : g.subject,
    packageCode: g.packageCode,
    packageName: g.pkg ? `${g.packageCode} — ${g.pkg.name}` : g.packageCode,
    category: g.category,
    description: g.description,
    amountInvolved: g.amountInvolved,
    relatedRef: g.relatedRef || '—',
    contractorCompany: g.contractorCompany,
    contractorName: g.contractor?.name || '',
    level: g.currentLevel,
    assignedOfficer: g.assignedOfficer?.name || '',
    l1Officer: g.l1Officer?.name || '',
    l2Officer: g.l2Officer?.name || '',
    l3Officer: g.l3Officer?.name || '',
    status: getStatusLabel(g.status),
    submittedAt: g.submittedAt,
    ackDeadline: g.ackDeadline,
    acknowledgedAt: g.acknowledgedAt,
    originalDeadline: g.originalDeadline,
    currentDeadline: g.currentDeadline,
    pausedAt: g.pausedAt,
    pausedWorkingDays: g.pausedWorkingDays,
    resolvedAt: g.resolvedAt,
    autoCloseDeadline: g.autoCloseDeadline,
    resolutionReply: g.resolutionReply,
    closedAt: g.closedAt,
    rating: g.rating,
    reopenCount: g.reopenCount,
    linkedParentId: g.linkedParentId,
    attachments: publicAttachments,
    communications: (g.communications || []).map((c) => ({
      id: c.id,
      author: c.authorLabel,
      timestamp: c.createdAt,
      message: c.message,
      type: c.type,
    })),
    timeline: (g.timeline || [])
      .slice()
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .map((t) => ({
        id: t.id,
        status: t.status,
        detail: t.detail,
        timestamp: t.timestamp,
        actor: t.actor,
      })),
  };

  if (!isContractor) {
    base.internalNotes = (g.internalNotes || []).map((n) => ({
      id: n.id,
      author: n.authorLabel,
      timestamp: n.createdAt,
      text: n.text,
      attachment: n.attachmentName,
    }));
  }

  return base;
}


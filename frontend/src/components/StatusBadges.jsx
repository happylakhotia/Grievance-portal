import React from 'react';

const STATUS_MAP = {
  Submitted: {
    bg: 'bg-primary-container text-on-primary-container',
    icon: 'fiber_new',
  },
  Acknowledged: {
    bg: 'bg-info-container text-on-info-container',
    icon: 'mark_email_read',
  },
  'Under Review': {
    bg: 'bg-level3-container text-on-level3-container',
    icon: 'manage_search',
  },
  'Awaiting Contractor': {
    bg: 'bg-warning-container text-on-warning-container',
    icon: 'hourglass_top',
  },
  Resolved: {
    bg: 'bg-success-container text-on-success-container',
    icon: 'check_circle',
  },
  Closed: {
    bg: 'bg-closed-container text-on-closed-container',
    icon: 'verified',
  },
  Reopened: {
    bg: 'bg-reopened-container text-on-reopened-container',
    icon: 'replay',
  },
  Breached: {
    bg: 'bg-error-container text-on-error-container',
    icon: 'error',
  },
};

export function StatusBadge({ status }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.Submitted;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${cfg.bg} text-label-sm font-label whitespace-nowrap`}
    >
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
        {cfg.icon}
      </span>
      {status}
    </span>
  );
}

export function LevelBadge({ level, suffix = '' }) {
  const styles =
    level === 3
      ? 'bg-level3-container text-on-level3-container'
      : level === 2
      ? 'bg-warning-container text-on-warning-container'
      : 'bg-primary-container text-on-primary-container';

  return (
    <span className={`px-2 py-0.5 rounded ${styles} text-label-sm font-label whitespace-nowrap`}>
      Level {level}
      {suffix ? ` — ${suffix}` : ''}
    </span>
  );
}

export function SlaHealthBadge({ health }) {
  if (!health) return null;
  if (health.code === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-label-sm font-label whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-error" />
        {health.label === 'Breached' ? 'Breached' : 'Overdue'}
      </span>
    );
  }
  if (health.code === 'approaching') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container text-label-sm font-label whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-warning" />
        Approaching
      </span>
    );
  }
  if (health.code === 'paused') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-paused-container text-on-paused-container text-label-sm font-label whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-paused" />
        Paused
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container text-on-success-container text-label-sm font-label whitespace-nowrap">
      <span className="w-2 h-2 rounded-full bg-success" />
      On Track
    </span>
  );
}


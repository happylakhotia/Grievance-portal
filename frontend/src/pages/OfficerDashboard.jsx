import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { SlaHealthBadge, StatusBadge } from '../components/StatusBadges';
import { useApp } from '../context/useApp';
import { CATEGORIES, PACKAGES } from '../data/mockSeed';
import { computeSlaHealth, formatISTDate } from '../utils/slaEngine';

export default function OfficerDashboard({ filterMode = 'all' }) {
  const { currentUser, visibleGrievances, nowIso, holidays, searchQuery } = useApp();

  const [catFilter, setCatFilter] = useState('');
  const [pkgFilter, setPkgFilter] = useState('');
  const [healthFilter, setHealthFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const enriched = useMemo(() => {
    return visibleGrievances.map((g) => ({
      ...g,
      health: computeSlaHealth(g, nowIso, holidays),
    }));
  }, [visibleGrievances, nowIso, holidays]);

  const stats = useMemo(() => {
    const assigned = enriched.filter((g) => !['Closed', 'Resolved'].includes(g.status)).length;
    const submitted = enriched.filter((g) => g.status === 'Submitted').length;
    const awaitingAck = enriched.filter(
      (g) => g.status === 'Submitted' && !g.acknowledgedAt
    ).length;
    const underReview = enriched.filter((g) => g.status === 'Under Review').length;
    const approaching = enriched.filter((g) => g.health.code === 'approaching').length;
    const overdue = enriched.filter((g) => g.health.code === 'overdue').length;
    return { assigned, submitted, awaitingAck, underReview, approaching, overdue };
  }, [enriched]);

  const overdueAlert = enriched.find((g) => g.health.code === 'overdue');
  const ackDueAlert = enriched.find((g) => g.status === 'Submitted' && !g.acknowledgedAt);

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enriched.filter((g) => {
      if (filterMode === 'escalated' && g.level <= 1 && g.status !== 'Breached') return false;
      if (catFilter && g.category !== catFilter) return false;
      if (pkgFilter && g.packageCode !== pkgFilter) return false;
      if (healthFilter) {
        if (healthFilter === 'On Track' && g.health.code !== 'on_track') return false;
        if (healthFilter === 'Approaching' && g.health.code !== 'approaching') return false;
        if (healthFilter === 'Overdue' && g.health.code !== 'overdue') return false;
      }
      if (priorityFilter === 'Urgent' && g.health.code !== 'overdue' && g.health.code !== 'approaching') {
        return false;
      }
      if (
        q &&
        !g.id.toLowerCase().includes(q) &&
        !g.contractorCompany.toLowerCase().includes(q) &&
        !g.subject.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enriched, filterMode, catFilter, pkgFilter, healthFilter, priorityFilter, searchQuery]);

  const levelNum = currentUser?.level || 1;
  const pageTitle =
    filterMode === 'escalated'
      ? 'Escalated Grievances Queue'
      : levelNum === 1
      ? 'Package Engineer Action Queue'
      : levelNum === 2
      ? 'Project Director Escalation Queue'
      : 'Chief Engineer Executive Queue';

  return (
    <AppShell
      breadcrumb={[
        {
          label:
            filterMode === 'escalated'
              ? 'Escalated Grievances'
              : `Level ${levelNum} Officer Dashboard`,
        },
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">{pageTitle}</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {levelNum === 1
              ? 'Level 1 assigned grievances • Acknowledge within 2 working days, resolve within 7 working days (IST)'
              : `Level ${levelNum} assigned grievances • Resolve within 5 working days (IST)`}
          </p>
        </div>
      </div>

      {/* 6 Level-1 KPI Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 items-stretch">
        <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">
            Assigned Grievances
          </span>
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {stats.assigned}
          </span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">New / Submitted</span>
          <span className="font-headline text-headline-lg text-primary tabular-nums">
            {stats.submitted}
          </span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Awaiting Ack.</span>
          <span className="font-headline text-headline-lg text-info tabular-nums">
            {stats.awaitingAck}
          </span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Under Review</span>
          <span className="font-headline text-headline-lg text-level3 tabular-nums">
            {stats.underReview}
          </span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">
            Approaching SLA
          </span>
          <span className="font-headline text-headline-lg text-warning tabular-nums">
            {stats.approaching}
          </span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Overdue</span>
          <span className="font-headline text-headline-lg text-error tabular-nums">
            {stats.overdue}
          </span>
        </article>
      </section>

      {/* Escalation Warnings & Priority Strip */}
      {(overdueAlert || ackDueAlert) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {overdueAlert && (
            <article className="bg-surface border border-error/50 rounded-md p-4 shadow-sm flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span
                  className="material-symbols-outlined text-error text-[22px] mt-0.5"
                  aria-hidden="true"
                >
                  warning
                </span>
                <div>
                  <span className="font-title text-title-md text-error block">
                    Escalation Warning: {overdueAlert.id}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Overdue by {overdueAlert.health.overdueDays || 1} working day •{' '}
                    {overdueAlert.level < 3
                      ? `Auto-escalates to Level ${overdueAlert.level + 1} at 18:00 IST.`
                      : 'Marked Breached at Level 3.'}
                  </span>
                </div>
              </div>
              <Link
                to={`/officer/grievances/${overdueAlert.id}`}
                className="shrink-0 px-3 py-1.5 rounded bg-error text-on-error font-label text-label-md"
              >
                Review Now
              </Link>
            </article>
          )}

          {ackDueAlert && (
            <article className="bg-surface border border-warning/50 rounded-md p-4 shadow-sm flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span
                  className="material-symbols-outlined text-warning text-[22px] mt-0.5"
                  aria-hidden="true"
                >
                  schedule
                </span>
                <div>
                  <span className="font-title text-title-md text-warning block">
                    Acknowledgement Due Today: {ackDueAlert.id}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    2-day acknowledgement SLA expires at 18:00 IST •{' '}
                    {ackDueAlert.contractorCompany} ({ackDueAlert.packageCode}).
                  </span>
                </div>
              </div>
              <Link
                to={`/officer/grievances/${ackDueAlert.id}`}
                className="shrink-0 px-3 py-1.5 rounded border border-warning text-warning font-label text-label-md hover:bg-warning-container/40"
              >
                Acknowledge
              </Link>
            </article>
          )}
        </section>
      )}

      {/* Assigned Grievances Table with Multi-Filters */}
      <section
        id="assigned-table"
        className="bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden"
      >
        <div className="p-4 border-b border-outline-variant flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter Category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 text-body-sm bg-background border border-outline-variant rounded text-on-surface"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter Package"
            value={pkgFilter}
            onChange={(e) => setPkgFilter(e.target.value)}
            className="px-3 py-2 text-body-sm bg-background border border-outline-variant rounded text-on-surface"
          >
            <option value="">All Packages</option>
            {PACKAGES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.code}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter SLA Status"
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            className="px-3 py-2 text-body-sm bg-background border border-outline-variant rounded text-on-surface"
          >
            <option value="">All SLA Health</option>
            <option value="On Track">On Track</option>
            <option value="Approaching">Approaching Deadline</option>
            <option value="Overdue">Overdue / Breached</option>
          </select>
          <select
            aria-label="Filter Priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 text-body-sm bg-background border border-outline-variant rounded text-on-surface"
          >
            <option value="">All Priorities</option>
            <option value="Urgent">High / Urgent</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Grievance ID
                </th>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Contractor / Company
                </th>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Package
                </th>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Category
                </th>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Subject
                </th>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Ack. Deadline
                </th>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Resolution Deadline
                </th>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  SLA Health
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-right text-label-md text-on-surface-variant font-label"
                >
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((g) => (
                <tr key={g.id} className="hover:bg-surface-container-low">
                  <td className="px-4 py-3.5 font-mono text-mono-md text-primary font-medium whitespace-nowrap">
                    {g.id}
                  </td>
                  <td className="px-4 py-3.5 text-body-sm text-on-surface">
                    {g.contractorCompany}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-mono-sm text-on-surface-variant whitespace-nowrap">
                    {g.packageCode}
                  </td>
                  <td className="px-4 py-3.5 text-body-sm text-on-surface-variant">
                    {g.category}
                  </td>
                  <td className="px-4 py-3.5 text-body-md text-on-surface font-medium">
                    {g.shortSubject}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-body-sm tabular-nums whitespace-nowrap ${
                      !g.acknowledgedAt ? 'text-warning font-medium' : 'text-on-surface-variant'
                    }`}
                  >
                    {formatISTDate(g.ackDeadline)}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-body-sm tabular-nums whitespace-nowrap ${
                      g.health.code === 'overdue' ? 'text-error font-medium' : 'text-on-surface'
                    }`}
                  >
                    {formatISTDate(g.currentDeadline)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={g.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <SlaHealthBadge health={g.health} />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link
                      to={`/officer/grievances/${g.id}`}
                      className="font-label text-label-md text-primary hover:underline"
                    >
                      Review
                    </Link>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-body-md text-outline">
                    No grievances in this queue match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}


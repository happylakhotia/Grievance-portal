import React, { useMemo } from 'react';
import AppShell from '../components/AppShell';
import { useApp } from '../context/useApp';
import { CATEGORIES } from '../data/mockSeed';
import { countWorkingDaysBetween, formatINR } from '../utils/slaEngine';

export default function ReportsPage() {
  const { visibleGrievances, nowIso, holidays } = useApp();

  const analytics = useMemo(() => {
    const openList = visibleGrievances.filter(
      (g) => !['Closed', 'Resolved'].includes(g.status)
    );

    const byLevel = [1, 2, 3].map((lvl) => ({
      level: `Level ${lvl}`,
      count: openList.filter((g) => g.level === lvl).length,
    }));

    const byCategory = CATEGORIES.map((cat) => ({
      category: cat,
      count: openList.filter((g) => g.category === cat).length,
    }));

    const buckets = { '0–7': 0, '8–15': 0, '16–30': 0, '30+': 0 };
    openList.forEach((g) => {
      const days = countWorkingDaysBetween(g.submittedAt, nowIso, holidays);
      if (days <= 7) buckets['0–7'] += 1;
      else if (days <= 15) buckets['8–15'] += 1;
      else if (days <= 30) buckets['16–30'] += 1;
      else buckets['30+'] += 1;
    });

    const resolvedList = visibleGrievances.filter((g) => g.resolvedAt);
    const avgResolutionDays =
      resolvedList.length > 0
        ? (
            resolvedList.reduce(
              (acc, g) => acc + countWorkingDaysBetween(g.submittedAt, g.resolvedAt, holidays),
              0
            ) / resolvedList.length
          ).toFixed(1)
        : '—';

    const officerMap = {};
    visibleGrievances.forEach((g) => {
      const name = g.assignedOfficer || 'Unassigned';
      if (!officerMap[name]) {
        officerMap[name] = { name, total: 0, breached: 0 };
      }
      officerMap[name].total += 1;
      if (g.status === 'Breached') officerMap[name].breached += 1;
    });

    return {
      openCount: openList.length,
      byLevel,
      byCategory,
      buckets,
      avgResolutionDays,
      officers: Object.values(officerMap),
    };
  }, [visibleGrievances, nowIso, holidays]);

  const handleExportCsv = () => {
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
    const rows = visibleGrievances.map((g) => [
      g.id,
      `"${g.contractorCompany}"`,
      g.packageCode,
      `"${g.category}"`,
      `"${g.subject.replace(/"/g, '""')}"`,
      g.amountInvolved || '',
      `Level ${g.level}`,
      `"${g.assignedOfficer}"`,
      g.status,
      g.originalDeadline,
      g.currentDeadline,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'grievancehub_register.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell breadcrumb={[{ label: 'SLA Analytics & Reports' }]}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            SLA Performance &amp; Ageing Analytics
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Working-day ageing buckets, breach rates by officer, and register export.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container font-label text-label-md"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            download
          </span>
          <span>Export Register (CSV / Excel)</span>
        </button>
      </div>

      {/* Top Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="bg-surface border border-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-md text-on-surface-variant block">
            Open Grievances
          </span>
          <span className="font-headline text-headline-lg text-primary tabular-nums mt-1 block">
            {analytics.openCount}
          </span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-md text-on-surface-variant block">
            Avg. Resolution Time
          </span>
          <span className="font-headline text-headline-lg text-success tabular-nums mt-1 block">
            {analytics.avgResolutionDays} Working Days
          </span>
        </article>
        <article className="bg-surface border border-outline-variant rounded-md p-5 shadow-sm">
          <span className="font-label text-label-md text-on-surface-variant block">
            Total Financial Exposure
          </span>
          <span className="font-headline text-headline-lg text-on-surface font-mono tabular-nums mt-1 block">
            {formatINR(
              visibleGrievances.reduce((sum, g) => sum + (Number(g.amountInvolved) || 0), 0)
            )}
          </span>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ageing Buckets */}
        <article className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-on-surface">
            Open Grievances by Ageing Bucket (Working Days)
          </h2>
          <div className="flex flex-col gap-3">
            {Object.entries(analytics.buckets).map(([label, count]) => {
              const pct = analytics.openCount
                ? Math.round((count / analytics.openCount) * 100)
                : 0;
              return (
                <div key={label} className="flex flex-col gap-1">
                  <div className="flex justify-between text-body-sm">
                    <span className="font-medium text-on-surface">{label} working days</span>
                    <span className="font-mono text-on-surface-variant tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        label === '30+'
                          ? 'bg-error'
                          : label === '16–30'
                          ? 'bg-warning'
                          : 'bg-primary'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* Open by Level & Category */}
        <article className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-on-surface">
            Open Grievances by Escalation Level &amp; Category
          </h2>
          <div className="grid grid-cols-3 gap-3">
            {analytics.byLevel.map((item) => (
              <div
                key={item.level}
                className="p-3 rounded bg-surface-container-low border border-outline-variant text-center"
              >
                <span className="font-label text-label-sm text-on-surface-variant block">
                  {item.level}
                </span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
          <div className="divide-y divide-outline-variant">
            {analytics.byCategory.map((c) => (
              <div key={c.category} className="py-2 flex items-center justify-between text-body-sm">
                <span className="text-on-surface">{c.category}</span>
                <span className="font-mono font-medium text-on-surface-variant tabular-nums">
                  {c.count}
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* Breach Rate Per Officer */}
      <article className="bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden">
        <header className="p-4 border-b border-outline-variant">
          <h2 className="font-title text-title-lg text-on-surface">Breach Rate per Officer</h2>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Officer
                </th>
                <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Assigned Grievances
                </th>
                <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Breached
                </th>
                <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                  Breach Rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {analytics.officers.map((o) => {
                const rate = o.total ? Math.round((o.breached / o.total) * 100) : 0;
                return (
                  <tr key={o.name} className="hover:bg-surface-container-low">
                    <td className="px-4 py-3 text-body-md font-medium text-on-surface">{o.name}</td>
                    <td className="px-4 py-3 font-mono text-mono-sm tabular-nums">{o.total}</td>
                    <td className="px-4 py-3 font-mono text-mono-sm text-error tabular-nums">
                      {o.breached}
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-sm tabular-nums">{rate}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </article>
    </AppShell>
  );
}


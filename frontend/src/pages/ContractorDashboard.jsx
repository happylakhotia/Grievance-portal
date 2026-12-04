import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { LevelBadge, StatusBadge } from '../components/StatusBadges';
import { useApp } from '../context/useApp';
import { PACKAGES } from '../data/mockSeed';
import { formatINR, formatISTDate } from '../utils/slaEngine';

export default function ContractorDashboard({ tableOnly = false }) {
  const { currentUser, visibleGrievances, searchQuery } = useApp();

  const [tableFilter, setTableFilter] = useState('');
  const [pkgFilter, setPkgFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('deadline_asc');
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const stats = useMemo(() => {
    const total = visibleGrievances.length;
    const open = visibleGrievances.filter((g) => !['Resolved', 'Closed'].includes(g.status)).length;
    const underReview = visibleGrievances.filter((g) => g.status === 'Under Review').length;
    const awaiting = visibleGrievances.filter((g) => g.status === 'Awaiting Contractor').length;
    const resolved = visibleGrievances.filter((g) =>
      ['Resolved', 'Closed'].includes(g.status)
    ).length;
    const escalated = visibleGrievances.filter(
      (g) => g.level > 1 || g.status === 'Breached'
    ).length;
    const submitted = visibleGrievances.filter((g) => g.status === 'Submitted').length;

    return { total, open, underReview, awaiting, resolved, escalated, submitted };
  }, [visibleGrievances]);

  const filteredGrievances = useMemo(() => {
    const q = (tableFilter || searchQuery).trim().toLowerCase();
    const list = visibleGrievances.filter((g) => {
      if (pkgFilter && g.packageCode !== pkgFilter) return false;
      if (statusFilter && g.status !== statusFilter) return false;
      if (
        q &&
        !g.id.toLowerCase().includes(q) &&
        !g.subject.toLowerCase().includes(q) &&
        !(g.relatedRef || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const da = new Date(a.currentDeadline).getTime();
      const db = new Date(b.currentDeadline).getTime();
      return sortOrder === 'deadline_asc' ? da - db : db - da;
    });
  }, [visibleGrievances, tableFilter, searchQuery, pkgFilter, statusFilter, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredGrievances.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = filteredGrievances.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  // Donut chart segments (circumference = 2 * pi * 46 ≈ 289)
  const C = 289;
  const totalCount = Math.max(1, stats.total);
  const segResolved = (stats.resolved / totalCount) * C;
  const segReview = (stats.underReview / totalCount) * C;
  const segAwaiting = (stats.awaiting / totalCount) * C;
  const segEscalated = (visibleGrievances.filter((g) => g.status === 'Breached').length / totalCount) * C;
  const segSubmitted = Math.max(0, C - (segResolved + segReview + segAwaiting + segEscalated));

  const watchItems = visibleGrievances
    .filter((g) => g.status === 'Awaiting Contractor' || g.level > 1 || g.status === 'Breached')
    .slice(0, 2);

  return (
    <AppShell
      breadcrumb={[{ label: tableOnly ? 'My Grievances' : 'Contractor Dashboard' }]}
    >
      {/* Page Header & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            {tableOnly ? 'My Company Grievances' : 'Contractor Grievance Overview'}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Showing grievances filed by {currentUser?.company} • All timestamps in IST (Working-Day
            SLA)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {visibleGrievances[0] && (
            <Link
              to={`/contractor/grievances/${visibleGrievances[0].id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-surface text-on-surface border border-outline-variant hover:bg-surface-container-low font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                track_changes
              </span>
              <span>Track Existing Grievance</span>
            </Link>
          )}
          <Link
            to="/contractor/raise"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container transition-colors duration-state-change font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add_circle
            </span>
            <span>Raise New Grievance</span>
          </Link>
        </div>
      </div>

      {!tableOnly && (
        <>
          {/* 6 Top KPI Cards */}
          <section
            className="grid grid-cols-2 md:grid-cols-3 gap-4 items-stretch"
            aria-label="Grievance Summary Metrics"
          >
            <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  Total Grievances
                </span>
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-variant"
                  aria-hidden="true"
                >
                  inventory_2
                </span>
              </div>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {stats.total}
              </span>
            </article>

            <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  Open Grievances
                </span>
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  aria-hidden="true"
                >
                  folder_open
                </span>
              </div>
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {stats.open}
              </span>
            </article>

            <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  Under Review
                </span>
                <span
                  className="material-symbols-outlined text-[18px] text-level3"
                  aria-hidden="true"
                >
                  manage_search
                </span>
              </div>
              <span className="font-headline text-headline-lg text-level3 tabular-nums">
                {stats.underReview}
              </span>
            </article>

            <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  Awaiting Response
                </span>
                <span
                  className="material-symbols-outlined text-[18px] text-warning"
                  aria-hidden="true"
                >
                  hourglass_top
                </span>
              </div>
              <span className="font-headline text-headline-lg text-warning tabular-nums">
                {stats.awaiting}
              </span>
            </article>

            <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">Resolved</span>
                <span
                  className="material-symbols-outlined text-[18px] text-success"
                  aria-hidden="true"
                >
                  check_circle
                </span>
              </div>
              <span className="font-headline text-headline-lg text-success tabular-nums">
                {stats.resolved}
              </span>
            </article>

            <article className="bg-surface border border-outline-variant rounded-md p-4 shadow-sm flex flex-col justify-between gap-2 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">Escalated</span>
                <span
                  className="material-symbols-outlined text-[18px] text-error"
                  aria-hidden="true"
                >
                  trending_up
                </span>
              </div>
              <span className="font-headline text-headline-lg text-error tabular-nums">
                {stats.escalated}
              </span>
            </article>
          </section>

          {/* Charts & SLA Watch Row */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Status Distribution Donut Chart */}
            <article className="lg:col-span-4 bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
              <header className="flex items-center justify-between">
                <h2 className="font-title text-title-lg text-on-surface">Status Distribution</h2>
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {stats.total} Total
                </span>
              </header>
              <div className="flex items-center gap-6">
                <svg
                  viewBox="0 0 120 120"
                  className="w-32 h-32 shrink-0"
                  role="img"
                  aria-label="Donut chart of grievance statuses"
                >
                  <circle cx="60" cy="60" r="46" fill="none" stroke="#E2E8F0" strokeWidth="14" />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#15803D"
                    strokeWidth="14"
                    strokeDasharray={`${segResolved} ${C}`}
                    strokeDashoffset="0"
                    transform="rotate(-90 60 60)"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#6D28D9"
                    strokeWidth="14"
                    strokeDasharray={`${segReview} ${C}`}
                    strokeDashoffset={-segResolved}
                    transform="rotate(-90 60 60)"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#C2410C"
                    strokeWidth="14"
                    strokeDasharray={`${segAwaiting} ${C}`}
                    strokeDashoffset={-(segResolved + segReview)}
                    transform="rotate(-90 60 60)"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#B91C1C"
                    strokeWidth="14"
                    strokeDasharray={`${segEscalated} ${C}`}
                    strokeDashoffset={-(segResolved + segReview + segAwaiting)}
                    transform="rotate(-90 60 60)"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="14"
                    strokeDasharray={`${segSubmitted} ${C}`}
                    strokeDashoffset={-(segResolved + segReview + segAwaiting + segEscalated)}
                    transform="rotate(-90 60 60)"
                  />
                  <text
                    x="60"
                    y="57"
                    textAnchor="middle"
                    className="fill-on-surface font-headline"
                    fontSize="18"
                    fontWeight="700"
                  >
                    {stats.total}
                  </text>
                  <text
                    x="60"
                    y="73"
                    textAnchor="middle"
                    className="fill-on-surface-variant font-label"
                    fontSize="10"
                  >
                    Grievances
                  </text>
                </svg>
                <ul className="flex flex-col gap-2 text-body-sm w-full">
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-success" />
                      Resolved / Closed
                    </span>
                    <span className="font-medium tabular-nums">{stats.resolved}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-level3" />
                      Under Review
                    </span>
                    <span className="font-medium tabular-nums">{stats.underReview}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-warning" />
                      Awaiting Reply
                    </span>
                    <span className="font-medium tabular-nums">{stats.awaiting}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-error" />
                      Escalated
                    </span>
                    <span className="font-medium tabular-nums">{stats.escalated}</span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                      Submitted
                    </span>
                    <span className="font-medium tabular-nums">{stats.submitted}</span>
                  </li>
                </ul>
              </div>
            </article>

            {/* Grievance Trends Over Time Line Chart */}
            <article className="lg:col-span-4 bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
              <header className="flex items-center justify-between">
                <h2 className="font-title text-title-lg text-on-surface">
                  Grievance Trends (6 Months)
                </h2>
                <span className="font-label text-label-sm text-success">
                  {Math.round((stats.resolved / totalCount) * 100)}% Resolved
                </span>
              </header>
              <svg
                viewBox="0 0 320 130"
                className="w-full h-36"
                role="img"
                aria-label="Line chart of submitted vs resolved grievances"
              >
                <line x1="25" y1="20" x2="305" y2="20" stroke="#E2E8F0" strokeDasharray="3 3" />
                <line x1="25" y1="60" x2="305" y2="60" stroke="#E2E8F0" strokeDasharray="3 3" />
                <line x1="25" y1="100" x2="305" y2="100" stroke="#E2E8F0" />
                <polyline
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points="35,75 88,58 141,65 194,40 247,50 300,32"
                />
                <polyline
                  fill="none"
                  stroke="#15803D"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points="35,88 88,70 141,72 194,55 247,48 300,38"
                />
                <text x="35" y="118" textAnchor="middle" fontSize="10" fill="#64748B">
                  Jul
                </text>
                <text x="88" y="118" textAnchor="middle" fontSize="10" fill="#64748B">
                  Aug
                </text>
                <text x="141" y="118" textAnchor="middle" fontSize="10" fill="#64748B">
                  Sep
                </text>
                <text x="194" y="118" textAnchor="middle" fontSize="10" fill="#64748B">
                  Oct
                </text>
                <text x="247" y="118" textAnchor="middle" fontSize="10" fill="#64748B">
                  Nov
                </text>
                <text x="300" y="118" textAnchor="middle" fontSize="10" fill="#64748B">
                  Dec
                </text>
              </svg>
              <div className="flex items-center gap-4 text-label-sm text-on-surface-variant">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-primary inline-block" />
                  Submitted
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-success inline-block" />
                  Resolved
                </span>
              </div>
            </article>

            {/* Approaching SLA Deadline & Recent Updates */}
            <article className="lg:col-span-4 bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
              <header className="flex items-center justify-between">
                <h2 className="font-title text-title-lg text-on-surface">Action &amp; SLA Watch</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container text-label-sm font-label">
                  {watchItems.length} Urgent
                </span>
              </header>
              <div className="flex flex-col gap-2.5">
                {watchItems.map((item) => {
                  const isAwaiting = item.status === 'Awaiting Contractor';
                  return (
                    <Link
                      key={item.id}
                      to={`/contractor/grievances/${item.id}`}
                      className={`p-3 rounded border border-outline-variant ${
                        isAwaiting ? 'hover:border-warning' : 'hover:border-error'
                      } bg-surface-container-low/50 flex flex-col gap-1 transition-colors`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-mono-sm text-primary font-medium">
                          {item.id}
                        </span>
                        <span
                          className={`text-label-sm font-label ${
                            isAwaiting ? 'text-warning' : 'text-error'
                          }`}
                        >
                          {isAwaiting
                            ? 'Reply Requested'
                            : item.status === 'Breached'
                            ? 'Breached'
                            : `Escalated to L${item.level}`}
                        </span>
                      </div>
                      <span className="text-body-sm font-medium text-on-surface">
                        {item.shortSubject} • {item.packageCode}
                      </span>
                      <span className="text-body-sm text-on-surface-variant tabular-nums">
                        {isAwaiting
                          ? 'SLA clock paused awaiting your response'
                          : `Deadline: ${formatISTDate(item.currentDeadline)}, 18:00 IST`}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </article>
          </section>
        </>
      )}

      {/* Full Grievance Table */}
      <section id="grievance-table">
        <div className="bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden">
          <div className="p-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-64">
                <span
                  className="material-symbols-outlined text-outline text-[18px] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={tableFilter}
                  onChange={(e) => {
                    setTableFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Filter by ID, subject, ref..."
                  className="w-full pl-9 pr-3 py-2 text-body-sm bg-background border border-outline-variant rounded text-on-surface placeholder:text-outline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
                />
              </div>
              <select
                aria-label="Filter by Package"
                value={pkgFilter}
                onChange={(e) => {
                  setPkgFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-body-sm bg-background border border-outline-variant rounded text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
              >
                <option value="">All Packages</option>
                {PACKAGES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by Status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-body-sm bg-background border border-outline-variant rounded text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
              >
                <option value="">All Statuses</option>
                <option value="Submitted">Submitted</option>
                <option value="Acknowledged">Acknowledged</option>
                <option value="Under Review">Under Review</option>
                <option value="Awaiting Contractor">Awaiting Contractor</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
                <option value="Reopened">Reopened</option>
                <option value="Breached">Breached</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSortOrder((s) => (s === 'deadline_asc' ? 'deadline_desc' : 'deadline_asc'))
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline-variant bg-surface text-label-md text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  swap_vert
                </span>
                <span>Sort: Deadline ({sortOrder === 'deadline_asc' ? 'Asc' : 'Desc'})</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Grievance ID
                  </th>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Subject
                  </th>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Package
                  </th>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Amount Involved
                  </th>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Level
                  </th>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Submitted
                  </th>
                  <th scope="col" className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Current Deadline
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
                {pagedRows.map((g) => (
                  <tr key={g.id} className="hover:bg-surface-container-low transition-colors">
                    <td className="px-4 py-3.5 font-mono text-mono-md text-primary font-medium tabular-nums whitespace-nowrap">
                      {g.id}
                    </td>
                    <td className="px-4 py-3.5 text-body-md text-on-surface font-medium">
                      {g.shortSubject}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-mono-sm text-on-surface-variant whitespace-nowrap">
                      {g.packageCode}
                    </td>
                    <td className="px-4 py-3.5 text-body-sm text-on-surface-variant">
                      {g.category}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-mono-sm text-on-surface tabular-nums whitespace-nowrap">
                      {g.amountInvolved ? formatINR(g.amountInvolved) : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <LevelBadge level={g.level} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={g.status} />
                    </td>
                    <td className="px-4 py-3.5 text-body-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatISTDate(g.submittedAt)}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-body-sm tabular-nums whitespace-nowrap ${
                        g.status === 'Breached'
                          ? 'text-error font-medium'
                          : g.level > 1
                          ? 'text-warning font-medium'
                          : g.status === 'Resolved' || g.status === 'Closed'
                          ? 'text-success'
                          : 'text-on-surface'
                      }`}
                    >
                      {formatISTDate(g.currentDeadline)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        to={`/contractor/grievances/${g.id}`}
                        className="font-label text-label-md text-primary hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
                {pagedRows.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-body-md text-outline">
                      No grievances match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-outline-variant flex items-center justify-between bg-surface">
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Showing {filteredGrievances.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–
              {Math.min(currentPage * pageSize, filteredGrievances.length)} of{' '}
              {filteredGrievances.length} grievances
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded border border-outline-variant text-label-md text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded border border-outline-variant text-label-md text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}


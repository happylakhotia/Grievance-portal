import React, { useState } from 'react';
import AppShell from '../components/AppShell';
import { useApp } from '../context/useApp';
import { formatISTDateTime, toISTParts } from '../utils/slaEngine';

const OFFICER_POOL = [
  'Vikramaditya Nair',
  'Arjun Verma',
  'Ananya Deshmukh',
  'S. K. Menon',
];

export default function AdminPage() {
  const {
    nowIso,
    testClockIso,
    setDevClock,
    advanceDevClockHours,
    routingTable,
    updateRoutingRule,
    holidays,
    addHoliday,
    removeHoliday,
    leaves,
    addLeave,
    auditLogs,
    variantAMode,
    setVariantAMode,
  } = useApp();

  const [tab, setTab] = useState('clock');
  const [customDate, setCustomDate] = useState(toISTParts(nowIso).isoDate);
  const [customTime, setCustomTime] = useState('17:00');
  const [holDate, setHolDate] = useState('');
  const [holName, setHolName] = useState('');
  const [leaveForm, setLeaveForm] = useState({
    officerName: 'Vikramaditya Nair',
    level: 1,
    fromDate: '2026-12-04',
    toDate: '2026-12-07',
    alternateOfficer: 'Arjun Verma',
    reason: 'Site Inspection / Training',
  });

  const applyCustomClock = (e) => {
    e.preventDefault();
    if (!customDate) return;
    const [y, m, d] = customDate.split('-').map(Number);
    const [hh, mm] = (customTime || '12:00').split(':').map(Number);
    const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0) - 5.5 * 3600 * 1000;
    setDevClock(new Date(utcMs).toISOString());
  };

  const tabs = [
    { id: 'clock', label: 'Dev Test Clock & SLA Rules', icon: 'schedule' },
    { id: 'routing', label: 'Routing Table', icon: 'alt_route' },
    { id: 'holidays', label: 'Holiday Calendar', icon: 'event' },
    { id: 'leaves', label: 'Officer Leave & Alternates', icon: 'person_off' },
    { id: 'audit', label: 'Audit Trail', icon: 'history' },
  ];

  return (
    <AppShell breadcrumb={[{ label: 'Admin & Test Clock' }]}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Administration, Routing &amp; Dev Test Clock
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Manage IST working-day calendar, category-package routing, and test-clock simulation.
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-md bg-surface border border-outline-variant flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-[18px]">schedule</span>
          <span className="font-mono text-mono-sm text-on-surface tabular-nums">
            {formatISTDateTime(nowIso)}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-outline-variant pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded font-label text-label-md transition-colors ${
              tab === t.id
                ? 'bg-primary text-on-primary'
                : 'bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Dev Test Clock */}
      {tab === 'clock' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
            <header>
              <h2 className="font-headline text-headline-md text-on-surface">
                Dev Mode Test Clock (IST)
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Jump forward in time to trigger automatic level escalations (L1 → L2 → L3 →
                Breached) and 10-working-day auto-closures.
              </p>
            </header>

            <div className="p-4 rounded bg-surface-container-low border border-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Active Portal Time (IST)
                </span>
                <span className="font-mono text-title-lg text-primary font-medium tabular-nums">
                  {formatISTDateTime(nowIso)}
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-info-container text-on-info-container font-label text-label-sm">
                {testClockIso ? 'Simulated Test Clock' : 'Live System Time'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => advanceDevClockHours(24)}
                className="px-3.5 py-2 rounded border border-outline-variant bg-surface hover:bg-surface-container-low font-label text-label-md"
              >
                +1 Day
              </button>
              <button
                type="button"
                onClick={() => advanceDevClockHours(48)}
                className="px-3.5 py-2 rounded border border-outline-variant bg-surface hover:bg-surface-container-low font-label text-label-md"
              >
                +2 Days
              </button>
              <button
                type="button"
                onClick={() => advanceDevClockHours(24 * 7)}
                className="px-3.5 py-2 rounded bg-warning text-on-warning font-label text-label-md"
              >
                +1 Week (Trigger Escalations)
              </button>
              <button
                type="button"
                onClick={() => setDevClock('2026-12-02T06:00:00Z')}
                className="px-3.5 py-2 rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container-low font-label text-label-md"
              >
                Reset Demo Clock
              </button>
            </div>

            <form
              onSubmit={applyCustomClock}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-outline-variant items-end"
            >
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface">Set IST Date</span>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="px-3 py-2 rounded border border-outline-variant bg-surface text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface">Set IST Time</span>
                <input
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="px-3 py-2 rounded border border-outline-variant bg-surface text-body-sm"
                />
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md"
              >
                Apply Clock
              </button>
            </form>
          </section>

          <section className="lg:col-span-5 bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-on-surface">
              SLA Policy &amp; Variant Controls
            </h2>
            <ul className="flex flex-col gap-2.5 text-body-sm text-on-surface-variant">
              <li className="flex justify-between">
                <span>Level 1 Acknowledge SLA</span>
                <strong className="text-on-surface">2 Working Days</strong>
              </li>
              <li className="flex justify-between">
                <span>Level 1 Resolution SLA</span>
                <strong className="text-on-surface">7 Working Days</strong>
              </li>
              <li className="flex justify-between">
                <span>Level 2 &amp; Level 3 SLA</span>
                <strong className="text-on-surface">5 Working Days each</strong>
              </li>
              <li className="flex justify-between">
                <span>Daily Cutoff (IST)</span>
                <strong className="text-on-surface">18:00 IST</strong>
              </li>
              <li className="flex justify-between">
                <span>Non-Working Days</span>
                <strong className="text-on-surface">Sun, 2nd &amp; 4th Sat, Holidays</strong>
              </li>
            </ul>

            <div className="pt-4 border-t border-outline-variant flex items-center justify-between gap-3">
              <div>
                <span className="font-label text-label-md text-on-surface block">
                  Variant A: High-Value Fast-Track
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Grievances over ₹25,00,000 skip Level 1 and start at Level 2.
                </span>
              </div>
              <input
                type="checkbox"
                checked={variantAMode}
                onChange={(e) => setVariantAMode(e.target.checked)}
                className="rounded border-outline-variant text-primary focus:ring-primary h-5 w-5"
              />
            </div>
          </section>
        </div>
      )}

      {/* Routing Table */}
      {tab === 'routing' && (
        <section className="bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden">
          <header className="p-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-lg text-on-surface">
                Category + Package Routing Matrix
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Edits apply only to newly submitted grievances; existing grievances retain their
                assigned officer.
              </p>
            </div>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Package
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Category
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Level 1 Officer
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Level 2 Officer
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Level 3 Officer
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {routingTable.map((rule) => (
                  <tr key={rule.id} className="hover:bg-surface-container-low">
                    <td className="px-4 py-3 font-mono text-mono-sm font-medium">
                      {rule.packageCode}
                    </td>
                    <td className="px-4 py-3 text-body-sm">{rule.category}</td>
                    {['l1', 'l2', 'l3'].map((field) => (
                      <td key={field} className="px-4 py-3">
                        <select
                          value={rule[field]}
                          onChange={(e) => updateRoutingRule(rule.id, field, e.target.value)}
                          className="px-2.5 py-1.5 rounded border border-outline-variant bg-surface text-body-sm"
                        >
                          {OFFICER_POOL.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Holiday Calendar */}
      {tab === 'holidays' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden">
            <header className="p-4 border-b border-outline-variant">
              <h2 className="font-title text-title-lg text-on-surface">
                Database Holiday Calendar (IST)
              </h2>
            </header>
            <div className="divide-y divide-outline-variant">
              {holidays.map((h) => (
                <div key={h.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <span className="font-mono text-mono-sm text-primary mr-3">{h.date}</span>
                    <span className="font-body text-body-md text-on-surface">{h.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeHoliday(h.id)}
                    className="text-label-md text-error hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              addHoliday(holDate, holName);
              setHolDate('');
              setHolName('');
            }}
            className="lg:col-span-5 bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4 self-start"
          >
            <h3 className="font-title text-title-lg text-on-surface">Add Public Holiday</h3>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Date (IST)</span>
              <input
                type="date"
                required
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="px-3 py-2 rounded border border-outline-variant text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Holiday Name</span>
              <input
                type="text"
                required
                value={holName}
                onChange={(e) => setHolName(e.target.value)}
                placeholder="e.g. State Foundation Day"
                className="px-3 py-2 rounded border border-outline-variant text-body-sm"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md"
            >
              Add Holiday
            </button>
          </form>
        </section>
      )}

      {/* Officer Leave & Alternates */}
      {tab === 'leaves' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden">
            <header className="p-4 border-b border-outline-variant">
              <h2 className="font-title text-title-lg text-on-surface">
                Scheduled Officer Leave &amp; Alternates
              </h2>
            </header>
            <div className="divide-y divide-outline-variant">
              {leaves.map((l) => (
                <div key={l.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-title text-title-md text-on-surface block">
                      {l.officerName} (L{l.level}) → Alternate: {l.alternateOfficer}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      {l.fromDate} to {l.toDate} • {l.reason}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              addLeave(leaveForm);
            }}
            className="lg:col-span-5 bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3 self-start"
          >
            <h3 className="font-title text-title-lg text-on-surface">Record Officer Leave</h3>
            <select
              value={leaveForm.officerName}
              onChange={(e) => setLeaveForm({ ...leaveForm, officerName: e.target.value })}
              className="px-3 py-2 rounded border border-outline-variant text-body-sm"
            >
              {OFFICER_POOL.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <select
              value={leaveForm.alternateOfficer}
              onChange={(e) => setLeaveForm({ ...leaveForm, alternateOfficer: e.target.value })}
              className="px-3 py-2 rounded border border-outline-variant text-body-sm"
            >
              {OFFICER_POOL.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={leaveForm.fromDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
                className="px-3 py-2 rounded border border-outline-variant text-body-sm"
              />
              <input
                type="date"
                value={leaveForm.toDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                className="px-3 py-2 rounded border border-outline-variant text-body-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md"
            >
              Save Leave Entry
            </button>
          </form>
        </section>
      )}

      {/* Audit Trail */}
      {tab === 'audit' && (
        <section className="bg-surface border border-outline-variant rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    When (IST)
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Grievance
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Who
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    What
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    Old Value
                  </th>
                  <th className="px-4 py-3 text-label-md text-on-surface-variant font-label">
                    New Value
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {auditLogs.map((a) => (
                  <tr key={a.id} className="hover:bg-surface-container-low">
                    <td className="px-4 py-3 text-body-sm tabular-nums whitespace-nowrap">
                      {formatISTDateTime(a.timestamp)}
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-sm text-primary">
                      {a.grievanceId}
                    </td>
                    <td className="px-4 py-3 text-body-sm font-medium">{a.actor}</td>
                    <td className="px-4 py-3 text-body-sm">{a.action}</td>
                    <td className="px-4 py-3 text-body-sm text-on-surface-variant">{a.oldValue}</td>
                    <td className="px-4 py-3 text-body-sm text-on-surface font-medium">
                      {a.newValue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </AppShell>
  );
}


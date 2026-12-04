import React from 'react';
import AppShell from '../components/AppShell';

export default function HelpPage() {
  return (
    <AppShell breadcrumb={[{ label: 'Help & SLA Rules' }]}>
      <div className="max-w-4xl flex flex-col gap-6">
        <header>
          <h1 className="font-headline text-headline-lg text-on-surface">
            GrievanceHub SLA &amp; Escalation Reference
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Standard operating procedure for road infrastructure grievance redressal.
          </p>
        </header>

        <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-on-surface">Working-Day SLA Matrix (IST)</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded bg-surface-container-low border border-outline-variant">
              <span className="font-label text-label-md text-primary block">
                Level 1 — Package Engineer
              </span>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Acknowledge within <strong>2 working days</strong>; resolve within{' '}
                <strong>7 working days</strong>.
              </p>
            </div>
            <div className="p-4 rounded bg-surface-container-low border border-outline-variant">
              <span className="font-label text-label-md text-warning block">
                Level 2 — Project Director
              </span>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Receives escalated Level 1 grievances with a{' '}
                <strong>5-working-day</strong> resolution SLA.
              </p>
            </div>
            <div className="p-4 rounded bg-surface-container-low border border-outline-variant">
              <span className="font-label text-label-md text-level3 block">
                Level 3 — Chief Engineer
              </span>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Head office escalation tier with a <strong>5-working-day</strong> resolution SLA
                before marked <strong>Breached</strong>.
              </p>
            </div>
          </div>
          <ul className="list-disc pl-5 text-body-sm text-on-surface-variant space-y-1.5 pt-2">
            <li>Working days exclude Sundays, 2nd &amp; 4th Saturdays, and configured holidays.</li>
            <li>Submissions after 18:00 IST begin counting from the next working day.</li>
            <li>
              While status is <strong>Awaiting Contractor</strong>, the SLA clock pauses and shifts
              forward once the contractor replies.
            </li>
            <li>
              Resolved grievances without contractor dispute for <strong>10 working days</strong>{' '}
              close automatically.
            </li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}


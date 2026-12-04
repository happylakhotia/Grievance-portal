import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { LevelBadge, StatusBadge } from '../components/StatusBadges';
import { useApp } from '../context/useApp';
import {
  computeSlaHealth,
  formatINR,
  formatISTDateTime,
} from '../utils/slaEngine';

export default function OfficerGrievanceReview() {
  const { id } = useParams();
  const {
    visibleGrievances,
    nowIso,
    holidays,
    acknowledgeGrievance,
    startReview,
    requestInfo,
    resolveGrievance,
    addInternalNote,
  } = useApp();

  const grievance =
    visibleGrievances.find((g) => g.id === id) ||
    visibleGrievances.find((g) => g.id === 'GRV-2026-0006') ||
    visibleGrievances[0];

  const [requestInfoOpen, setRequestInfoOpen] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveReply, setResolveReply] = useState('');
  const [internalText, setInternalText] = useState('');
  const [internalFile, setInternalFile] = useState('');

  if (!grievance) {
    return (
      <AppShell breadcrumb={[{ label: 'Officer Review' }]}>
        <div className="bg-surface border border-outline-variant rounded-md p-8 text-center">
          <p className="text-body-md text-on-surface">Grievance not found.</p>
          <Link to="/officer" className="text-primary font-label text-label-md mt-2 inline-block">
            Back to Queue
          </Link>
        </div>
      </AppShell>
    );
  }

  const slaHealth = computeSlaHealth(grievance, nowIso, holidays);

  const handleSaveInternalNote = () => {
    if (!internalText.trim()) return;
    addInternalNote(grievance.id, internalText.trim(), internalFile || null);
    setInternalText('');
    setInternalFile('');
  };

  return (
    <AppShell
      headerLeft={
        <div className="flex items-center gap-3">
          <Link
            to="/officer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Queue</span>
          </Link>
          <span className="font-mono text-mono-md text-primary font-medium">{grievance.id}</span>
        </div>
      }
      headerRight={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setRequestInfoOpen((v) => !v)}
            className="px-3.5 py-2 rounded border border-warning text-warning hover:bg-warning-container/40 font-label text-label-md"
          >
            Request Info
          </button>
          <button
            type="button"
            onClick={() => setResolveOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-success text-on-success hover:opacity-90 font-label text-label-md"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            <span>Resolve Grievance</span>
          </button>
        </div>
      }
    >
      {/* Header Summary */}
      <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-mono-md text-primary font-medium">{grievance.id}</span>
            <StatusBadge status={grievance.status} />
            <LevelBadge level={grievance.level} />
            {slaHealth.code === 'overdue' && (
              <span className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-label-sm font-label">
                Overdue by {slaHealth.overdueDays || 1} Day
              </span>
            )}
          </div>
          <h1 className="font-headline text-headline-lg text-on-surface">{grievance.subject}</h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Contractor: <strong>{grievance.contractorCompany}</strong> • Package:{' '}
            <strong>{grievance.packageCode}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => acknowledgeGrievance(grievance.id)}
            className="px-3 py-1.5 rounded border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-low"
          >
            Acknowledge
          </button>
          <button
            type="button"
            onClick={() => startReview(grievance.id)}
            className="px-3 py-1.5 rounded bg-primary text-on-primary text-label-md"
          >
            Start Review
          </button>
        </div>
      </section>

      {/* Request Additional Information Drawer/Panel (Toggled) */}
      {requestInfoOpen && (
        <section className="bg-surface border border-warning rounded-md p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-on-surface">
              Request Additional Information (Pauses SLA Clock)
            </h2>
            <button
              type="button"
              onClick={() => setRequestInfoOpen(false)}
              className="text-outline hover:text-on-surface"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <textarea
            rows={3}
            value={infoMessage}
            onChange={(e) => setInfoMessage(e.target.value)}
            placeholder={`Specify the clarification or document required from ${grievance.contractorCompany}...`}
            className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
          />
          <div className="flex items-center justify-between">
            <span className="font-body text-body-sm text-on-surface-variant">
              SLA clock pauses immediately until contractor replies.
            </span>
            <button
              type="button"
              onClick={() => {
                requestInfo(grievance.id, infoMessage);
                setInfoMessage('');
                setRequestInfoOpen(false);
              }}
              className="px-4 py-2 rounded bg-warning text-on-warning font-label text-label-md"
            >
              Send Request (Set Awaiting Contractor)
            </button>
          </div>
        </section>
      )}

      {/* Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Contractor Submission & Clearly Separated Internal Notes */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <article className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-on-surface">
              Contractor Submission
            </h2>
            <p className="font-body text-body-md text-on-surface">{grievance.description}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded bg-surface-container-low border border-outline-variant">
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Related Reference
                </span>
                <span className="font-mono text-mono-md text-on-surface">
                  {grievance.relatedRef}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Category
                </span>
                <span className="font-title text-title-md text-on-surface">
                  {grievance.category}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Amount Involved
                </span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {grievance.amountInvolved ? formatINR(grievance.amountInvolved) : '—'}
                </span>
              </div>
            </div>
            {grievance.attachments?.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {grievance.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded border border-outline-variant text-label-md text-on-surface hover:border-primary"
                  >
                    <span className="material-symbols-outlined text-error text-[18px]">
                      picture_as_pdf
                    </span>
                    <span>{att.name}</span>
                    <span className="material-symbols-outlined text-outline text-[16px]">
                      visibility
                    </span>
                  </div>
                ))}
              </div>
            )}
          </article>

          {/* Private Internal Officer Notes (Visually Separated) */}
          <article className="bg-reopened-container/30 border-2 border-dashed border-reopened rounded-md p-6 flex flex-col gap-4">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-reopened/30 pb-3">
              <div className="flex items-center gap-2">
                <span
                  className="material-symbols-outlined text-reopened text-[20px]"
                  aria-hidden="true"
                >
                  lock
                </span>
                <h2 className="font-headline text-headline-md text-on-reopened-container">
                  Internal Officer Notes
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded bg-error text-on-error font-label text-label-sm">
                INTERNAL – NOT VISIBLE TO CONTRACTOR
              </span>
            </header>

            {grievance.internalNotes?.length > 0 ? (
              grievance.internalNotes.map((note) => (
                <div
                  key={note.id}
                  className="p-3.5 rounded bg-surface border border-outline-variant flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-on-surface">{note.author}</span>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      {formatISTDateTime(note.timestamp)}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant">{note.text}</p>
                  {note.attachment && (
                    <span className="inline-flex items-center gap-1 text-label-sm text-primary mt-1">
                      <span className="material-symbols-outlined text-[14px]">attach_file</span>
                      {note.attachment}
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p className="font-body text-body-sm text-on-reopened-container">
                No internal notes added yet.
              </p>
            )}

            <div className="flex flex-col gap-2">
              <textarea
                rows={2}
                value={internalText}
                onChange={(e) => setInternalText(e.target.value)}
                placeholder="Add a private internal note (never visible to contractor)..."
                className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-reopened"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-variant bg-surface text-label-md text-on-surface cursor-pointer">
                  <span className="material-symbols-outlined text-[16px]">attach_file</span>
                  <span>{internalFile || 'Upload Internal Attachment'}</span>
                  <input
                    type="file"
                    className="sr-only"
                    onChange={(e) => setInternalFile(e.target.files?.[0]?.name || '')}
                  />
                </label>
                <button
                  type="button"
                  onClick={handleSaveInternalNote}
                  className="px-4 py-1.5 rounded bg-reopened text-on-reopened font-label text-label-md"
                >
                  Save Internal Note
                </button>
              </div>
            </div>
          </article>
        </div>

        {/* Right: SLA & Escalation History */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <article className="bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
            <h2 className="font-title text-title-lg text-on-surface border-b border-outline-variant pb-2">
              SLA &amp; Escalation Status
            </h2>
            <dl className="flex flex-col gap-2.5 text-body-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">Original Deadline</dt>
                <dd className="font-medium text-on-surface tabular-nums text-right">
                  {formatISTDateTime(grievance.originalDeadline)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">Current Deadline</dt>
                <dd className="font-medium text-primary tabular-nums text-right">
                  {formatISTDateTime(grievance.currentDeadline)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">SLA Health</dt>
                <dd
                  className={`font-medium ${
                    slaHealth.code === 'overdue'
                      ? 'text-error'
                      : slaHealth.code === 'approaching'
                      ? 'text-warning'
                      : 'text-success'
                  }`}
                >
                  {slaHealth.code === 'overdue'
                    ? `Overdue (${slaHealth.overdueDays} Working Day${
                        slaHealth.overdueDays > 1 ? 's' : ''
                      })`
                    : slaHealth.label}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">Next Auto-Escalation</dt>
                <dd className="font-medium text-warning">
                  {grievance.level < 3
                    ? `Level ${grievance.level + 1} at 18:00 IST`
                    : 'Breached if missed'}
                </dd>
              </div>
            </dl>
          </article>

          <article className="bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
            <h2 className="font-title text-title-lg text-on-surface">Grievance History</h2>
            <ol className="relative border-l-2 border-outline-variant ml-2 pl-4 flex flex-col gap-4 text-body-sm">
              {grievance.timeline.map((step) => (
                <li key={step.id}>
                  <span className="font-label text-label-md text-on-surface block">
                    {step.status}
                  </span>
                  <span className="text-on-surface-variant tabular-nums">
                    {formatISTDateTime(step.timestamp)} • {step.actor}
                  </span>
                </li>
              ))}
            </ol>
          </article>
        </aside>
      </div>

      {/* Resolve Grievance Modal */}
      {resolveOpen && (
        <div
          className="fixed inset-0 z-50 bg-sidebar/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolve-modal-title"
        >
          <div className="bg-surface border border-outline-variant rounded-lg max-w-lg w-full p-6 shadow-xl flex flex-col gap-4">
            <header className="flex items-center justify-between border-b border-outline-variant pb-3">
              <h2 id="resolve-modal-title" className="font-headline text-headline-md text-on-surface">
                Resolve Grievance {grievance.id}
              </h2>
              <button
                type="button"
                onClick={() => setResolveOpen(false)}
                className="text-outline hover:text-on-surface"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Official Resolution Reply (Visible to Contractor) *
              </span>
              <textarea
                rows={4}
                required
                value={resolveReply}
                onChange={(e) => setResolveReply(e.target.value)}
                placeholder="Provide the formal resolution summary and approval reference..."
                className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
              />
            </label>
            <div className="flex items-center justify-between pt-2">
              <span className="font-body text-body-sm text-on-surface-variant">
                Auto-closes after 10 working days if uncontested
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResolveOpen(false)}
                  className="px-4 py-2 rounded border border-outline-variant text-label-md text-on-surface"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resolveGrievance(grievance.id, resolveReply);
                    setResolveReply('');
                    setResolveOpen(false);
                  }}
                  className="px-4 py-2 rounded bg-success text-on-success font-label text-label-md"
                >
                  Confirm Resolution
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}


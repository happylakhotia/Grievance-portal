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

export default function GrievanceDetailsContractor() {
  const { id } = useParams();
  const {
    visibleGrievances,
    nowIso,
    holidays,
    contractorReply,
    acceptResolution,
    reopenGrievance,
    currentUser,
  } = useApp();

  const grievance =
    visibleGrievances.find((g) => g.id === id) || visibleGrievances[0];

  const [replyText, setReplyText] = useState('');
  const [replyFile, setReplyFile] = useState('');
  const [replyBanner, setReplyBanner] = useState(false);
  const [rating, setRating] = useState(5);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  if (!grievance) {
    return (
      <AppShell breadcrumb={[{ label: 'Grievance Details' }]}>
        <div className="bg-surface border border-outline-variant rounded-md p-8 text-center">
          <h1 className="font-headline text-headline-md text-on-surface">
            Grievance Not Found or Restricted
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-1">
            You can only view grievances filed by your own company.
          </p>
          <Link
            to="/contractor"
            className="inline-flex mt-4 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md"
          >
            Back to Dashboard
          </Link>
        </div>
      </AppShell>
    );
  }

  const slaHealth = computeSlaHealth(grievance, nowIso, holidays);

  const handleReplySubmit = (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    contractorReply(grievance.id, replyText.trim(), replyFile || null);
    setReplyText('');
    setReplyFile('');
    setReplyBanner(true);
  };

  const handlePrintAck = () => {
    window.print();
  };

  return (
    <AppShell
      headerLeft={
        <div className="flex items-center gap-3">
          <Link
            to="/contractor"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back</span>
          </Link>
          <span className="font-mono text-mono-md text-primary font-medium">{grievance.id}</span>
        </div>
      }
      headerRight={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePrintAck}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              picture_as_pdf
            </span>
            <span>Ack. Letter</span>
          </button>
          <span className="w-7 h-7 rounded-full bg-primary-container text-on-primary-container font-label text-label-md flex items-center justify-center">
            {currentUser?.initials}
          </span>
          <span className="hidden sm:inline font-label text-label-md text-on-surface">
            {currentUser?.name}
          </span>
        </div>
      }
    >
      {/* Grievance Summary Header */}
      <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-mono-md text-primary font-medium">
                {grievance.id}
              </span>
              <StatusBadge status={grievance.status} />
              <LevelBadge
                level={grievance.level}
                suffix={
                  grievance.level === 1
                    ? 'Package Engineer'
                    : grievance.level === 2
                    ? 'Project Director'
                    : 'Chief Engineer'
                }
              />
            </div>
            <h1 className="font-headline text-headline-lg text-on-surface">{grievance.subject}</h1>
          </div>
          <div className="text-left sm:text-right">
            <span className="font-label text-label-sm text-on-surface-variant block">Package</span>
            <span className="font-title text-title-md text-on-surface">
              {grievance.packageName}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant block tabular-nums">
              Submitted: {formatISTDateTime(grievance.submittedAt)}
            </span>
          </div>
        </div>
      </section>

      {/* Two-Column Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <article className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
            <h2 className="font-headline text-headline-md text-on-surface">Grievance Details</h2>
            <p className="font-body text-body-md text-on-surface leading-relaxed">
              {grievance.description}
            </p>
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded bg-surface-container-low border border-outline-variant">
              <div>
                <dt className="font-label text-label-sm text-on-surface-variant">Category</dt>
                <dd className="font-title text-title-md text-on-surface">{grievance.category}</dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-on-surface-variant">Amount Involved</dt>
                <dd className="font-mono text-mono-md text-on-surface font-medium tabular-nums">
                  {grievance.amountInvolved ? formatINR(grievance.amountInvolved) : '—'}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-on-surface-variant">
                  Related Reference
                </dt>
                <dd className="font-mono text-mono-md text-on-surface font-medium">
                  {grievance.relatedRef}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-2">
              <h3 className="font-title text-title-md text-on-surface">Uploaded Attachments</h3>
              {grievance.attachments?.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {grievance.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between p-3 rounded border border-outline-variant hover:border-primary bg-surface"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`material-symbols-outlined text-[20px] ${
                            att.type === 'pdf' ? 'text-error' : 'text-primary'
                          }`}
                          aria-hidden="true"
                        >
                          {att.type === 'pdf' ? 'picture_as_pdf' : 'image'}
                        </span>
                        <div className="min-w-0">
                          <span className="font-label text-label-md text-on-surface block truncate">
                            {att.name}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-variant">
                            {att.size}
                          </span>
                        </div>
                      </div>
                      <span
                        className="material-symbols-outlined text-outline text-[18px]"
                        aria-hidden="true"
                      >
                        download
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-body-sm text-outline">No attachments uploaded.</p>
              )}
            </div>
          </article>

          {/* Public Communication & Contractor Reply */}
          <article className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-surface">
                Official Communication
              </h2>
              <span className="font-label text-label-sm text-on-surface-variant">Public Record</span>
            </div>

            {grievance.communications?.length > 0 ? (
              <div className="flex flex-col gap-3">
                {grievance.communications.map((c) => (
                  <div
                    key={c.id}
                    className={`p-4 rounded border flex flex-col gap-2 ${
                      c.type === 'info_request'
                        ? 'border-warning bg-warning-container/30'
                        : c.type === 'resolution'
                        ? 'border-success bg-success-container/30'
                        : 'border-outline-variant bg-surface-container-low/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-title text-title-md text-on-surface">{c.author}</span>
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        {formatISTDateTime(c.timestamp)}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-on-surface">{c.message}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-sm text-on-surface-variant">
                No officer clarifications or public replies recorded yet.
              </p>
            )}

            {/* Contractor Reply Box */}
            {grievance.status === 'Awaiting Contractor' && (
              <form
                onSubmit={handleReplySubmit}
                className="flex flex-col gap-3 pt-2 border-t border-outline-variant"
              >
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Reply to Officer &amp; Upload Requested Documents
                  </span>
                  <textarea
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Enter your response and reference details..."
                    className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-low cursor-pointer">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      attach_file
                    </span>
                    <span>{replyFile || 'Attach PDF / DOCX'}</span>
                    <input
                      type="file"
                      className="sr-only"
                      onChange={(e) => setReplyFile(e.target.files?.[0]?.name || '')}
                    />
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container font-label text-label-lg"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      send
                    </span>
                    <span>Send Reply &amp; Resume SLA</span>
                  </button>
                </div>
              </form>
            )}

            {replyBanner && (
              <div className="p-3 rounded bg-success-container text-on-success-container text-body-sm font-medium">
                Response submitted. SLA clock resumed and extended by paused working-day duration.
              </div>
            )}
          </article>

          {/* Resolution Acceptance / Reopen Panel */}
          <article className="bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="font-title text-title-md text-on-surface">
                  Resolution Review Policy
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Once marked Resolved by an officer, you may accept the resolution or dispute and
                  reopen it within <strong>10 days</strong> of resolution.
                </span>
              </div>
              {grievance.status === 'Resolved' && (
                <div className="flex items-center gap-2.5 shrink-0">
                  <select
                    aria-label="Satisfaction rating"
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="px-2.5 py-2 rounded border border-outline-variant bg-background text-body-sm"
                  >
                    <option value={5}>5 ★</option>
                    <option value={4}>4 ★</option>
                    <option value={3}>3 ★</option>
                    <option value={2}>2 ★</option>
                    <option value={1}>1 ★</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => acceptResolution(grievance.id, rating)}
                    className="px-3.5 py-2 rounded bg-success text-on-success font-label text-label-md hover:opacity-90"
                  >
                    Accept Resolution
                  </button>
                  <button
                    type="button"
                    onClick={() => setReopenOpen((v) => !v)}
                    className="px-3.5 py-2 rounded border border-error text-error font-label text-label-md hover:bg-error-container/40"
                  >
                    Dispute / Reopen
                  </button>
                </div>
              )}
            </div>

            {reopenOpen && grievance.status === 'Resolved' && (
              <div className="pt-3 border-t border-outline-variant flex flex-col gap-3">
                <textarea
                  rows={2}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="State why the resolution is disputed..."
                  className="px-3 py-2 rounded border border-outline-variant bg-surface text-body-md"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReopenOpen(false)}
                    className="px-3 py-1.5 rounded border border-outline-variant text-label-md"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      reopenGrievance(
                        grievance.id,
                        reopenReason || 'Contractor disputed resolution'
                      );
                      setReopenOpen(false);
                      setReopenReason('');
                    }}
                    className="px-4 py-1.5 rounded bg-error text-on-error font-label text-label-md"
                  >
                    Confirm Reopen
                  </button>
                </div>
              </div>
            )}
          </article>
        </div>

        {/* Right Column: SLA Tracking Card & Visual Activity Timeline */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <article className="bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <header className="flex items-center justify-between border-b border-outline-variant pb-3">
              <h2 className="font-title text-title-lg text-on-surface">SLA Tracking (IST)</h2>
              {grievance.status === 'Awaiting Contractor' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-paused-container text-on-paused-container text-label-sm font-label">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    pause_circle
                  </span>
                  Paused
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label-sm font-label ${
                    slaHealth.code === 'overdue'
                      ? 'bg-error-container text-on-error-container'
                      : slaHealth.code === 'approaching'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-success-container text-on-success-container'
                  }`}
                >
                  {slaHealth.label}
                </span>
              )}
            </header>
            <dl className="flex flex-col gap-3 text-body-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">Original Deadline</dt>
                <dd className="font-medium text-on-surface tabular-nums text-right">
                  {formatISTDateTime(grievance.originalDeadline)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">Current Adjusted Deadline</dt>
                <dd className="font-medium text-primary tabular-nums text-right">
                  {formatISTDateTime(grievance.currentDeadline)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">Time Paused</dt>
                <dd className="font-mono text-mono-sm text-warning tabular-nums">
                  {grievance.pausedWorkingDays || 0} Working Day
                  {grievance.pausedWorkingDays === 1 ? '' : 's'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">Remaining Time</dt>
                <dd className="font-mono text-mono-sm text-success font-medium tabular-nums">
                  {slaHealth.code === 'overdue'
                    ? `Overdue (${slaHealth.overdueDays}d)`
                    : `${slaHealth.remainingDays ?? 0} Working Days`}
                </dd>
              </div>
              <div className="pt-3 border-t border-outline-variant flex justify-between gap-2">
                <dt className="text-on-surface-variant">Assigned Officer</dt>
                <dd className="font-medium text-on-surface text-right">
                  {grievance.assignedOfficer} (L{grievance.level})
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-on-surface-variant">Escalation Level</dt>
                <dd className="font-medium text-primary">Level {grievance.level}</dd>
              </div>
            </dl>
          </article>

          {/* Visual Activity Timeline */}
          <article className="bg-surface border border-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-on-surface">Lifecycle Timeline</h2>
            <ol className="relative border-l-2 border-outline-variant ml-2.5 pl-5 flex flex-col gap-5">
              {grievance.timeline.map((step, idx) => (
                <li key={step.id} className="relative">
                  <span
                    className={`absolute -left-[27px] top-1 w-3 h-3 rounded-full ring-4 ring-surface ${
                      idx === 0 ? 'bg-warning' : 'bg-primary'
                    }`}
                  />
                  <span className="font-label text-label-md text-on-surface block">
                    {step.status}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant block">
                    {step.detail}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    {formatISTDateTime(step.timestamp)} • {step.actor}
                  </span>
                </li>
              ))}
            </ol>
          </article>
        </aside>
      </div>
    </AppShell>
  );
}


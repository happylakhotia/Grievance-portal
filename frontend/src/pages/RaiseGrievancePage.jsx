import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { useApp } from '../context/useApp';
import { CATEGORIES, PACKAGES } from '../data/mockSeed';
import { formatINR, formatISTDateTime } from '../utils/slaEngine';

export default function RaiseGrievancePage() {
  const { visibleGrievances, raiseGrievance, nowIso, variantAMode } = useApp();

  const [step, setStep] = useState(1);
  const [packageCode, setPackageCode] = useState('PKG-01');
  const [category, setCategory] = useState('Payment Delay');
  const [subject, setSubject] = useState(
    'RA Bill #15 certification pending beyond contractual 28 days'
  );
  const [description, setDescription] = useState(
    'Interim Payment Certificate for RA Bill #15 covering earthwork and GSB layers between Km 134+200 and Km 142+800 was submitted on 03 Nov 2026. Certification and release are pending, impacting subcontractor cash flow.'
  );
  const [amountInvolved, setAmountInvolved] = useState('8460000');
  const [relatedRef, setRelatedRef] = useState('RA-BILL-15 / IPC-2026-11');
  const [linkedParentId, setLinkedParentId] = useState('');
  const [attachments, setAttachments] = useState([
    { id: 'f-1', name: 'RA_Bill_15_Measurement_Sheet.pdf', size: '2.4 MB', type: 'pdf' },
    { id: 'f-2', name: 'IPC_Submission_Acknowledgement.docx', size: '640 KB', type: 'doc' },
  ]);
  const [createdGrievance, setCreatedGrievance] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Duplicate check within 30 days on same package + category
  const duplicateMatch = useMemo(() => {
    const thirtyDaysMs = 30 * 24 * 3600 * 1000;
    const nowMs = new Date(nowIso).getTime();
    return visibleGrievances.find((g) => {
      if (g.packageCode !== packageCode || g.category !== category) return false;
      const age = nowMs - new Date(g.submittedAt).getTime();
      if (age > thirtyDaysMs) return false;
      return true;
    });
  }, [visibleGrievances, packageCode, category, nowIso]);

  const selectedPkg = PACKAGES.find((p) => p.code === packageCode) || PACKAGES[0];
  const numericAmount = Number(String(amountInvolved).replace(/[^0-9.]/g, '')) || 0;

  const handleAddFiles = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const mapped = files.map((f, idx) => ({
      id: `f-${Date.now()}-${idx}`,
      name: f.name,
      size: `${Math.max(1, Math.round(f.size / 1024))} KB`,
      type: f.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'doc',
    }));
    setAttachments((prev) => [...prev, ...mapped]);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const item = await raiseGrievance({
        packageCode,
        category,
        subject,
        description,
        amountInvolved: numericAmount || null,
        relatedRef,
        linkedParentId: linkedParentId || null,
        attachments,
      });
      setCreatedGrievance(item);
      setStep(5);
    } catch (err) {
      setSubmitError(err?.message || 'Failed to submit grievance. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepTabs = [
    { num: 1, label: 'Basic Info' },
    { num: 2, label: 'Details' },
    { num: 3, label: 'Attachments' },
    { num: 4, label: 'Review & Submit' },
  ];

  return (
    <AppShell
      breadcrumb={[
        { label: 'Contractor Dashboard', to: '/contractor' },
        { label: 'Raise New Grievance' },
      ]}
    >
      <div className="max-w-4xl w-full mx-auto flex flex-col gap-6">
        <header>
          <h1 className="font-headline text-headline-lg text-on-surface">Raise a New Grievance</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Submissions after 18:00 IST begin SLA counting on the next working day.
          </p>
        </header>

        {/* Multi-Step Stepper */}
        <ol
          className="grid grid-cols-4 gap-2 bg-surface border border-outline-variant rounded-md p-3"
          aria-label="Submission Steps"
        >
          {stepTabs.map((t) => {
            const active = step === t.num;
            return (
              <li
                key={t.num}
                onClick={() => step < 5 && setStep(t.num)}
                className={
                  active
                    ? 'flex items-center gap-2 p-2 rounded bg-primary-container text-on-primary-container cursor-pointer'
                    : 'flex items-center gap-2 p-2 rounded text-on-surface-variant cursor-pointer hover:bg-surface-container-low'
                }
              >
                <span
                  className={
                    active
                      ? 'w-6 h-6 rounded-full bg-primary text-on-primary text-label-sm font-label flex items-center justify-center'
                      : 'w-6 h-6 rounded-full bg-surface-container text-on-surface-variant text-label-sm font-label flex items-center justify-center'
                  }
                >
                  {t.num}
                </span>
                <span className="font-label text-label-md hidden sm:inline">{t.label}</span>
              </li>
            );
          })}
        </ol>

        {/* Step 1: Basic Information */}
        {step === 1 && (
          <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
            <h2 className="font-headline text-headline-md text-on-surface">
              Step 1 — Basic Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Project Package *</span>
                <select
                  value={packageCode}
                  onChange={(e) => setPackageCode(e.target.value)}
                  className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
                >
                  {PACKAGES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Automatically routes to the assigned Level 1 Package Engineer.
                </span>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Grievance Category *
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Select the category that best matches the contract clause.
                </span>
              </label>
            </div>

            {/* Duplicate Grievance Warning (Within 30 Days) */}
            {duplicateMatch && (
              <div className="p-4 rounded border border-warning bg-warning-container/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className="material-symbols-outlined text-warning text-[20px] mt-0.5"
                    aria-hidden="true"
                  >
                    warning
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-md text-on-warning-container">
                      Possible Duplicate Detected (Within 30 Days)
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      Similar grievance{' '}
                      <span className="font-mono font-medium text-on-surface">
                        {duplicateMatch.id}
                      </span>{' '}
                      (&ldquo;{duplicateMatch.shortSubject}&rdquo;) was raised for{' '}
                      {duplicateMatch.packageCode}.
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLinkedParentId(duplicateMatch.id)}
                    className={`px-3 py-1.5 rounded border font-label text-label-md ${
                      linkedParentId === duplicateMatch.id
                        ? 'border-success bg-success-container text-on-success-container'
                        : 'border-warning text-warning hover:bg-warning-container'
                    }`}
                  >
                    {linkedParentId === duplicateMatch.id
                      ? `Linked to ${duplicateMatch.id}`
                      : 'Link Existing Grievance'}
                  </button>
                  <Link
                    to={`/contractor/grievances/${duplicateMatch.id}`}
                    className="px-3 py-1.5 rounded border border-outline-variant text-label-md text-on-surface hover:bg-surface-container-low"
                  >
                    Open
                  </Link>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container font-label text-label-lg"
              >
                <span>Next: Grievance Details</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </section>
        )}

        {/* Step 2: Grievance Details */}
        {step === 2 && (
          <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
            <h2 className="font-headline text-headline-md text-on-surface">
              Step 2 — Grievance Details
            </h2>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Subject *</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Detailed Description *
              </span>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Amount Involved (Optional, in ₹)
                </span>
                <input
                  type="text"
                  value={amountInvolved}
                  onChange={(e) => setAmountInvolved(e.target.value)}
                  className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface font-mono text-mono-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
                />
                {variantAMode && numericAmount > 2500000 && (
                  <span className="text-body-sm text-info font-medium">
                    Variant A active: Amount exceeds ₹25 lakh — routes directly to Level 2.
                  </span>
                )}
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Related Reference (Bill / RFI / Drawing No.)
                </span>
                <input
                  type="text"
                  value={relatedRef}
                  onChange={(e) => setRelatedRef(e.target.value)}
                  className="px-3.5 py-2.5 rounded border border-outline-variant bg-surface font-mono text-mono-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
                />
              </label>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 rounded border border-outline-variant text-on-surface hover:bg-surface-container-low font-label text-label-lg"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container font-label text-label-lg"
              >
                <span>Next: Attachments</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </section>
        )}

        {/* Step 3: Attachments */}
        {step === 3 && (
          <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
            <h2 className="font-headline text-headline-md text-on-surface">
              Step 3 — Supporting Attachments
            </h2>
            <label className="border-2 border-dashed border-outline-variant hover:border-primary rounded-md p-8 bg-surface-container-low/50 flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-colors">
              <span className="material-symbols-outlined text-[36px] text-primary" aria-hidden="true">
                cloud_upload
              </span>
              <span className="font-title text-title-md text-on-surface">
                Drag and drop files here, or click to browse
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Supports PDF, JPG, PNG, and DOCX up to 15 MB per file
              </span>
              <input
                type="file"
                multiple
                onChange={handleAddFiles}
                className="sr-only"
              />
            </label>

            <div className="flex flex-col gap-2">
              {attachments.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 rounded border border-outline-variant bg-surface"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        file.type === 'pdf' ? 'text-error' : 'text-primary'
                      }`}
                      aria-hidden="true"
                    >
                      {file.type === 'pdf' ? 'picture_as_pdf' : 'description'}
                    </span>
                    <div>
                      <span className="font-label text-label-md text-on-surface block">
                        {file.name}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {file.size} • Uploaded
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.id !== file.id))
                    }
                    className="text-label-md text-error hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 rounded border border-outline-variant text-on-surface hover:bg-surface-container-low font-label text-label-lg"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container font-label text-label-lg"
              >
                <span>Next: Review &amp; Submit</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </section>
        )}

        {/* Step 4: Review & Submit */}
        {step === 4 && (
          <section className="bg-surface border border-outline-variant rounded-md p-6 shadow-sm flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-surface">
                Step 4 — Review &amp; Submit
              </h2>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="font-label text-label-md text-primary hover:underline"
              >
                Edit Details
              </button>
            </div>
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded bg-surface-container-low border border-outline-variant">
              <div>
                <dt className="font-label text-label-sm text-on-surface-variant">Package</dt>
                <dd className="font-body text-body-md text-on-surface font-medium">
                  {selectedPkg.code} — {selectedPkg.name}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-on-surface-variant">Category</dt>
                <dd className="font-body text-body-md text-on-surface font-medium">{category}</dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-on-surface-variant">Amount Involved</dt>
                <dd className="font-mono text-mono-md text-on-surface font-medium tabular-nums">
                  {numericAmount ? formatINR(numericAmount) : '—'}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-on-surface-variant">
                  Related Reference
                </dt>
                <dd className="font-mono text-mono-md text-on-surface font-medium">
                  {relatedRef || '—'}
                </dd>
              </div>
              <div className="md:col-span-2">
                <dt className="font-label text-label-sm text-on-surface-variant">Subject</dt>
                <dd className="font-body text-body-md text-on-surface font-medium">{subject}</dd>
              </div>
              {linkedParentId && (
                <div className="md:col-span-2">
                  <dt className="font-label text-label-sm text-on-surface-variant">
                    Linked Related Grievance
                  </dt>
                  <dd className="font-mono text-mono-md text-primary font-medium">
                    {linkedParentId}
                  </dd>
                </div>
              )}
            </dl>

            {submitError && (
              <div className="p-3 rounded border border-error bg-error-container text-on-error-container text-body-sm">
                {submitError}
              </div>
            )}

            <div className="flex justify-between pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep(3)}
                className="px-4 py-2.5 rounded border border-outline-variant text-on-surface hover:bg-surface-container-low font-label text-label-lg disabled:opacity-50"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container font-label text-label-lg disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  send
                </span>
                <span>{submitting ? 'Submitting...' : 'Submit Grievance'}</span>
              </button>
            </div>
          </section>
        )}

        {/* Step 5: Confirmation Screen */}
        {step === 5 && createdGrievance && (
          <section className="bg-surface border border-success rounded-md p-8 shadow-sm flex flex-col items-center text-center gap-4">
            <span className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
              <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
                check_circle
              </span>
            </span>
            <h2 className="font-headline text-headline-lg text-on-surface">
              Grievance Submitted Successfully
            </h2>
            <p className="font-body text-body-md text-on-surface-variant max-w-lg">
              Your grievance has been logged and assigned to the Level {createdGrievance.level}{' '}
              Officer ({createdGrievance.assignedOfficer}) for {createdGrievance.packageCode}.
            </p>
            <div className="w-full max-w-md grid grid-cols-2 gap-4 p-4 rounded bg-surface-container-low border border-outline-variant text-left">
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Grievance Number
                </span>
                <span className="font-mono text-mono-md text-primary font-medium">
                  {createdGrievance.id}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Current Status
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                  {createdGrievance.status}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Submission Date
                </span>
                <span className="font-body text-body-sm text-on-surface tabular-nums">
                  {formatISTDateTime(createdGrievance.submittedAt)}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Ack. Deadline (2 Working Days)
                </span>
                <span className="font-body text-body-sm text-on-surface tabular-nums">
                  {formatISTDateTime(createdGrievance.ackDeadline)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Link
                to={`/contractor/grievances/${createdGrievance.id}`}
                className="px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container font-label text-label-lg"
              >
                View Grievance Details
              </Link>
              <Link
                to="/contractor"
                className="px-4 py-2.5 rounded border border-outline-variant text-on-surface hover:bg-surface-container-low font-label text-label-lg"
              >
                Back to Dashboard
              </Link>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}


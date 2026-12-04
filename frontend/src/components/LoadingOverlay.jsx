import React from 'react';

export function Spinner({ className = 'w-5 h-5 text-primary' }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export function LoadingOverlay({ label = 'Processing...' }) {
  if (!label) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-sidebar/35 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="status"
      aria-live="polite"
    >
      <div className="bg-surface border border-outline-variant rounded-lg px-6 py-4 shadow-xl flex items-center gap-3.5">
        <Spinner className="w-6 h-6 text-primary shrink-0" />
        <div className="flex flex-col">
          <span className="font-title text-title-md text-on-surface">{label}</span>
          <span className="font-body text-body-sm text-on-surface-variant">
            Syncing with GrievanceHub server...
          </span>
        </div>
      </div>
    </div>
  );
}


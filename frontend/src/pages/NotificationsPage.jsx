import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { useApp } from '../context/useApp';
import { formatISTDateTime } from '../utils/slaEngine';

export default function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead, currentUser } = useApp();
  const [filter, setFilter] = useState('all');

  const items = notifications.filter((n) => {
    if (filter === 'unread' && n.read) return false;
    return true;
  });

  const detailBase =
    currentUser?.role === 'contractor' ? '/contractor/grievances' : '/officer/grievances';

  return (
    <AppShell breadcrumb={[{ label: 'Notifications Outbox' }]}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Notification Outbox (In-App &amp; Email)
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Every status transition, clarification request, and automatic escalation is logged here.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-3 py-2 text-body-sm bg-surface border border-outline-variant rounded"
          >
            <option value="all">All Notifications</option>
            <option value="unread">Unread Only</option>
          </select>
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="px-3.5 py-2 rounded border border-outline-variant bg-surface text-label-md text-on-surface hover:bg-surface-container-low"
          >
            Mark All Read
          </button>
        </div>
      </div>

      <section className="bg-surface border border-outline-variant rounded-md shadow-sm divide-y divide-outline-variant">
        {items.map((n) => (
          <div
            key={n.id}
            className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              n.read ? 'bg-surface' : 'bg-primary-container/20'
            }`}
          >
            <div className="flex items-start gap-3">
              <span
                className={`material-symbols-outlined text-[20px] mt-0.5 ${
                  n.read ? 'text-outline' : 'text-primary'
                }`}
              >
                {n.read ? 'drafts' : 'mark_email_unread'}
              </span>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-title text-title-md text-on-surface">{n.title}</span>
                  <span className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-label-sm text-on-surface-variant">
                    {n.channel}
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">{n.body}</p>
                <span className="font-body text-body-sm text-outline tabular-nums">
                  To: {n.recipient} • {formatISTDateTime(n.timestamp)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {n.grievanceId && (
                <Link
                  to={`${detailBase}/${n.grievanceId}`}
                  className="px-3 py-1.5 rounded border border-outline-variant text-label-md text-primary hover:bg-surface-container-low"
                >
                  Open {n.grievanceId}
                </Link>
              )}
              {!n.read && (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id)}
                  className="px-3 py-1.5 rounded bg-primary text-on-primary text-label-md"
                >
                  Mark Read
                </button>
              )}
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="p-8 text-center text-body-md text-outline">
            No notifications in this view.
          </div>
        )}
      </section>
    </AppShell>
  );
}


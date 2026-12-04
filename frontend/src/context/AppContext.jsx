import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../api/client';
import {
  DEMO_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_GRIEVANCES,
  INITIAL_HOLIDAYS,
  INITIAL_LEAVES,
  INITIAL_NOTIFICATIONS,
  INITIAL_ROUTING_TABLE,
  PACKAGES,
} from '../data/mockSeed';
import {
  addWorkingDaysIST,
  countWorkingDaysBetween,
  formatISTDateTime,
  toISTParts,
} from '../utils/slaEngine';
import { AppContext } from './useApp';

function resolveActiveOfficer(officerName, level, leaves, dateIso) {
  const dayStr = toISTParts(dateIso).isoDate;
  const match = leaves.find(
    (l) =>
      l.officerName === officerName &&
      l.level === level &&
      dayStr >= l.fromDate &&
      dayStr <= l.toDate
  );
  if (match) {
    return { assigned: match.alternateOfficer, onLeaveOriginal: officerName };
  }
  return { assigned: officerName, onLeaveOriginal: null };
}

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [backendConnected, setBackendConnected] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const [loadingAction, setLoadingAction] = useState(null);

  const [testClockIso, setTestClockIso] = useState(null);
  const [liveTickMs, setLiveTickMs] = useState(() => Date.now());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [grievances, setGrievances] = useState(INITIAL_GRIEVANCES);
  const [routingTable, setRoutingTable] = useState(INITIAL_ROUTING_TABLE);
  const [holidays, setHolidays] = useState(INITIAL_HOLIDAYS);
  const [leaves, setLeaves] = useState(INITIAL_LEAVES);
  const [officers, setOfficers] = useState([
    { id: 'usr-l1-nair', name: 'Vikramaditya Nair', level: 1 },
    { id: 'usr-l1-verma', name: 'Arjun Verma', level: 1 },
    { id: 'usr-l2-deshmukh', name: 'Ananya Deshmukh', level: 2 },
    { id: 'usr-l3-menon', name: 'S. K. Menon', level: 3 },
  ]);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [searchQuery, setSearchQuery] = useState('');
  const [variantAMode, setVariantAMode] = useState(false);

  // Tick real-time clock every second when running in live mode
  useEffect(() => {
    if (testClockIso) return undefined;
    const id = setInterval(() => {
      setLiveTickMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [testClockIso]);

  const nowIso = testClockIso || new Date(liveTickMs + serverOffsetMs).toISOString();

  const applyBootstrap = useCallback((bootstrap, reqSentAt = Date.now()) => {
    if (!bootstrap) return;
    if (bootstrap.grievances) setGrievances(bootstrap.grievances);
    const adminRes = bootstrap.adminState;
    if (adminRes) {
      setRoutingTable(adminRes.routingTable || []);
      setHolidays(adminRes.holidays || []);
      setLeaves(adminRes.leaves || []);
      if (adminRes.officers?.length) setOfficers(adminRes.officers);
      setAuditLogs(adminRes.auditLogs || []);
      setTestClockIso(adminRes.testClockIso || null);
      if (!adminRes.testClockIso && adminRes.nowIso) {
        const serverMs = new Date(adminRes.nowIso).getTime();
        const clientMidMs = Math.round((reqSentAt + Date.now()) / 2);
        setServerOffsetMs(serverMs - clientMidMs);
        setLiveTickMs(Date.now());
      }
      setVariantAMode(Boolean(adminRes.variantAMode));
    }
    if (bootstrap.notifications) setNotifications(bootstrap.notifications);
    setBackendConnected(true);
  }, []);

  const hydrateInFlightRef = useRef(null);

  const hydrateFromBackend = useCallback(() => {
    if (hydrateInFlightRef.current) {
      return hydrateInFlightRef.current;
    }
    const reqSentAt = Date.now();
    const promise = apiRequest('/bootstrap')
      .then((bootstrap) => {
        applyBootstrap(bootstrap, reqSentAt);
      })
      .finally(() => {
        hydrateInFlightRef.current = null;
      });
    hydrateInFlightRef.current = promise;
    return promise;
  }, [applyBootstrap]);

  const upsertGrievanceInState = useCallback((updatedGrievance) => {
    if (!updatedGrievance) return;
    setGrievances((prev) => {
      const exists = prev.some((g) => g.id === updatedGrievance.id);
      return exists
        ? prev.map((g) => (g.id === updatedGrievance.id ? updatedGrievance : g))
        : [updatedGrievance, ...prev];
    });
  }, []);

  // Periodically synchronize state and clock across all logged-in users
  useEffect(() => {
    if (!currentUser || !backendConnected) return undefined;
    const sync = () => {
      hydrateFromBackend().catch(() => {});
    };
    const timer = setInterval(sync, 30000);
    window.addEventListener('focus', sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', sync);
    };
  }, [currentUser, backendConnected, hydrateFromBackend]);

  // Restore JWT session on boot if backend is live
  useEffect(() => {
    let active = true;
    async function restore() {
      const token = getAuthToken();
      if (!token) {
        if (active) setLoadingSession(false);
        return;
      }
      try {
        const reqSentAt = Date.now();
        const me = await apiRequest('/auth/me?includeBootstrap=true');
        if (!active) return;
        setCurrentUser(me.user);
        if (me.bootstrap) {
          applyBootstrap(me.bootstrap, reqSentAt);
        } else {
          await hydrateFromBackend();
        }
      } catch {
        setAuthToken(null);
      } finally {
        if (active) setLoadingSession(false);
      }
    }
    restore();
    return () => {
      active = false;
    };
  }, [applyBootstrap, hydrateFromBackend]);

  const withLoading = useCallback(async (label, fn) => {
    setLoadingAction(label);
    try {
      return await fn();
    } finally {
      setLoadingAction(null);
    }
  }, []);

  const loginByEmail = (email, password = '') =>
    withLoading('Signing in...', async () => {
      try {
        const reqSentAt = Date.now();
        const res = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            demoBypass: !password || password === '••••••••••••',
            includeBootstrap: true,
          }),
        });
        setAuthToken(res.token);
        setCurrentUser(res.user);
        if (res.bootstrap) {
          applyBootstrap(res.bootstrap, reqSentAt);
        } else {
          await hydrateFromBackend();
        }
        return res.user;
      } catch {
        // Fallback to local preview mode if backend/DB is offline
        const found =
          DEMO_USERS.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) ||
          DEMO_USERS[0];
        setCurrentUser(found);
        setBackendConnected(false);
        return found;
      }
    });

  const switchRole = async (roleOrId) => {
    const found =
      DEMO_USERS.find((u) => u.id === roleOrId || u.role === roleOrId) || DEMO_USERS[0];
    return loginByEmail(found.email, '');
  };

  const logout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setBackendConnected(false);
  };

  const visibleGrievances = useMemo(() => {
    if (!currentUser) return [];
    if (backendConnected) return grievances;
    let list = grievances;
    if (currentUser.role === 'contractor') {
      list = grievances
        .filter((g) => g.contractorCompany === currentUser.company)
        .map(({ internalNotes: _internalNotes, ...safe }) => safe);
    } else if (currentUser.role === 'officer_l1') {
      list = grievances.filter(
        (g) =>
          g.level >= 1 &&
          (g.l1Officer === currentUser.name ||
            g.assignedOfficer === currentUser.name ||
            currentUser.packages.includes(g.packageCode))
      );
    } else if (currentUser.role === 'officer_l2') {
      list = grievances.filter((g) => g.level >= 2 || g.l2Officer === currentUser.name);
    }
    return list;
  }, [currentUser, grievances, backendConnected]);

  const appendAuditLocal = (entry) => {
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowIso,
        ...entry,
      },
      ...prev,
    ]);
  };

  const pushNotifLocal = (notif) => {
    setNotifications((prev) => [
      {
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowIso,
        read: false,
        channel: 'In-App & Email',
        ...notif,
      },
      ...prev,
    ]);
  };

  const setDevClock = async (iso) => {
    if (backendConnected) {
      await withLoading('Updating server clock...', async () => {
        await apiRequest('/admin/clock', {
          method: 'POST',
          body: JSON.stringify({ testClockIso: iso }),
        });
        await hydrateFromBackend();
      });
      return;
    }
    setTestClockIso(iso);
  };

  const advanceDevClockHours = async (hours) => {
    if (backendConnected) {
      await withLoading('Advancing clock & checking escalations...', async () => {
        await apiRequest('/admin/clock', {
          method: 'POST',
          body: JSON.stringify({ advanceHours: hours }),
        });
        await hydrateFromBackend();
      });
      return;
    }
    const next = new Date(new Date(nowIso).getTime() + hours * 3600 * 1000).toISOString();
    setTestClockIso(next);
  };

  const toggleVariantAMode = async (enabled) => {
    setVariantAMode(enabled);
    if (backendConnected) {
      await withLoading('Updating SLA settings...', async () => {
        await apiRequest('/admin/config', {
          method: 'POST',
          body: JSON.stringify({ variantAMode: enabled }),
        });
      });
    }
  };

  const raiseGrievance = async (payload) => {
    if (backendConnected) {
      return withLoading('Submitting grievance...', async () => {
        const res = await apiRequest('/grievances', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
        return res.grievance;
      });
    }

    const pkgObj = PACKAGES.find((p) => p.code === payload.packageCode) || PACKAGES[0];
    const route =
      routingTable.find(
        (r) => r.packageCode === payload.packageCode && r.category === payload.category
      ) || { l1: 'Vikramaditya Nair', l2: 'Ananya Deshmukh', l3: 'S. K. Menon' };

    const num = Number(String(payload.amountInvolved || '').replace(/[^0-9.]/g, '')) || null;
    const startLevel = variantAMode && num && num > 2500000 ? 2 : 1;
    const baseOfficer = startLevel === 2 ? route.l2 : route.l1;
    const { assigned, onLeaveOriginal } = resolveActiveOfficer(
      baseOfficer,
      startLevel,
      leaves,
      nowIso
    );
    const ackDeadline = addWorkingDaysIST(nowIso, 2, holidays);
    const deadline = addWorkingDaysIST(nowIso, startLevel === 2 ? 5 : 7, holidays);
    const newId = `GRV-2026-${String(grievances.length + 12).padStart(4, '0')}`;
    const newItem = {
      id: newId,
      subject: payload.subject,
      shortSubject: payload.subject.slice(0, 48),
      packageCode: pkgObj.code,
      packageName: `${pkgObj.code} — ${pkgObj.name}`,
      category: payload.category,
      description: payload.description,
      amountInvolved: num,
      relatedRef: payload.relatedRef || '—',
      contractorCompany: currentUser?.company || 'APCO Infratech Pvt. Ltd.',
      contractorName: currentUser?.name || 'Rajesh Sharma',
      level: startLevel,
      assignedOfficer: assigned,
      l1Officer: route.l1,
      l2Officer: route.l2,
      l3Officer: route.l3,
      status: 'Submitted',
      submittedAt: nowIso,
      ackDeadline,
      originalDeadline: deadline,
      currentDeadline: deadline,
      pausedWorkingDays: 0,
      reopenCount: 0,
      linkedParentId: payload.linkedParentId || null,
      attachments: payload.attachments || [],
      communications: [],
      internalNotes: [],
      timeline: [
        {
          id: `tl-${Date.now()}`,
          status: 'Submitted',
          detail: onLeaveOriginal
            ? `Filed by ${currentUser?.company}; routed to ${assigned} (alternate for ${onLeaveOriginal})`
            : `Filed by ${currentUser?.company}; assigned to Level ${startLevel} (${assigned})`,
          timestamp: nowIso,
          actor: currentUser?.name || 'R. Sharma',
        },
      ],
    };
    setGrievances((prev) => [newItem, ...prev]);
    appendAuditLocal({
      grievanceId: newId,
      actor: currentUser?.name || 'Rajesh Sharma',
      action: 'Grievance Raised',
      field: 'status',
      oldValue: '—',
      newValue: `Submitted (Level ${startLevel})`,
    });
    pushNotifLocal({
      grievanceId: newId,
      recipientRole: 'all',
      recipient: assigned,
      title: `New Grievance Assigned — ${newId}`,
      body: `${payload.subject} (${pkgObj.code} • ${payload.category}). Ack deadline: ${formatISTDateTime(ackDeadline)}.`,
    });
    return newItem;
  };

  const acknowledgeGrievance = async (id) => {
    if (backendConnected) {
      await withLoading('Acknowledging grievance...', async () => {
        const res = await apiRequest(`/grievances/${id}/acknowledge`, { method: 'POST' });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
      });
      return;
    }
    setGrievances((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              status: 'Acknowledged',
              acknowledgedAt: nowIso,
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  status: 'Acknowledged',
                  detail: `Acknowledged by ${currentUser?.name}`,
                  timestamp: nowIso,
                  actor: currentUser?.name || 'Officer',
                },
                ...g.timeline,
              ],
            }
          : g
      )
    );
  };

  const startReview = async (id) => {
    if (backendConnected) {
      await withLoading('Starting review...', async () => {
        const res = await apiRequest(`/grievances/${id}/start-review`, { method: 'POST' });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
      });
      return;
    }
    setGrievances((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              status: 'Under Review',
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  status: 'Under Review',
                  detail: `Review started by ${currentUser?.name}`,
                  timestamp: nowIso,
                  actor: currentUser?.name || 'Officer',
                },
                ...g.timeline,
              ],
            }
          : g
      )
    );
  };

  const requestInfo = async (id, message) => {
    if (!message.trim()) return;
    if (backendConnected) {
      await withLoading('Sending info request & pausing SLA...', async () => {
        const res = await apiRequest(`/grievances/${id}/request-info`, {
          method: 'POST',
          body: JSON.stringify({ message }),
        });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
      });
      return;
    }
    setGrievances((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              status: 'Awaiting Contractor',
              pausedAt: nowIso,
              communications: [
                ...g.communications,
                {
                  id: `comm-${Date.now()}`,
                  author: `${currentUser?.name} (${currentUser?.designation || 'Officer'})`,
                  timestamp: nowIso,
                  message,
                  type: 'info_request',
                },
              ],
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  status: 'Awaiting Contractor',
                  detail: 'Clarification requested; SLA clock paused',
                  timestamp: nowIso,
                  actor: currentUser?.name || 'Officer',
                },
                ...g.timeline,
              ],
            }
          : g
      )
    );
  };

  const contractorReply = async (id, message, attachmentName = null) => {
    if (!message.trim()) return;
    if (backendConnected) {
      await withLoading('Sending reply & resuming SLA...', async () => {
        const res = await apiRequest(`/grievances/${id}/reply`, {
          method: 'POST',
          body: JSON.stringify({ message, attachmentName }),
        });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
      });
      return;
    }
    setGrievances((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        const pausedDays = g.pausedAt
          ? Math.max(1, countWorkingDaysBetween(g.pausedAt, nowIso, holidays))
          : 1;
        const shiftedDeadline = addWorkingDaysIST(g.currentDeadline, pausedDays, holidays);
        return {
          ...g,
          status: 'Under Review',
          pausedAt: null,
          pausedWorkingDays: (g.pausedWorkingDays || 0) + pausedDays,
          currentDeadline: shiftedDeadline,
          communications: [
            ...g.communications,
            {
              id: `comm-${Date.now()}`,
              author: `${currentUser?.name || g.contractorName} (Contractor)`,
              timestamp: nowIso,
              message,
              type: 'contractor_reply',
            },
          ],
          timeline: [
            {
              id: `tl-${Date.now()}`,
              status: 'Under Review',
              detail: `Contractor replied; SLA resumed (+${pausedDays} working day${pausedDays > 1 ? 's' : ''})`,
              timestamp: nowIso,
              actor: currentUser?.name || 'Contractor',
            },
            ...g.timeline,
          ],
        };
      })
    );
  };

  const resolveGrievance = async (id, reply) => {
    if (!reply.trim()) return;
    if (backendConnected) {
      await withLoading('Resolving grievance...', async () => {
        const res = await apiRequest(`/grievances/${id}/resolve`, {
          method: 'POST',
          body: JSON.stringify({ reply }),
        });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
      });
      return;
    }
    const autoCloseDeadline = addWorkingDaysIST(nowIso, 10, holidays);
    setGrievances((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              status: 'Resolved',
              resolvedAt: nowIso,
              autoCloseDeadline,
              resolutionReply: reply,
              communications: [
                ...g.communications,
                {
                  id: `comm-${Date.now()}`,
                  author: `${currentUser?.name} (${currentUser?.designation || 'Officer'})`,
                  timestamp: nowIso,
                  message: reply,
                  type: 'resolution',
                },
              ],
              timeline: [
                {
                  id: `tl-${Date.now()}`,
                  status: 'Resolved',
                  detail: 'Official resolution issued; auto-closes in 10 working days',
                  timestamp: nowIso,
                  actor: currentUser?.name || 'Officer',
                },
                ...g.timeline,
              ],
            }
          : g
      )
    );
  };

  const acceptResolution = async (id, rating = 5) => {
    if (backendConnected) {
      await withLoading('Closing grievance...', async () => {
        const res = await apiRequest(`/grievances/${id}/accept`, {
          method: 'POST',
          body: JSON.stringify({ rating }),
        });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
      });
      return;
    }
    setGrievances((prev) =>
      prev.map((g) => (g.id === id ? { ...g, status: 'Closed', closedAt: nowIso, rating } : g))
    );
  };

  const reopenGrievance = async (id, reason = 'Resolution disputed by contractor') => {
    if (backendConnected) {
      await withLoading('Reopening grievance...', async () => {
        const res = await apiRequest(`/grievances/${id}/reopen`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
      });
      return;
    }
    setGrievances((prev) =>
      prev.map((g) =>
        g.id === id
          ? { ...g, status: 'Reopened', reopenCount: (g.reopenCount || 0) + 1 }
          : g
      )
    );
  };

  const addInternalNote = async (id, text, attachmentName = null) => {
    if (!currentUser || currentUser.role === 'contractor' || !text.trim()) return;
    if (backendConnected) {
      await withLoading('Saving internal note...', async () => {
        const res = await apiRequest(`/grievances/${id}/internal-notes`, {
          method: 'POST',
          body: JSON.stringify({ text, attachmentName }),
        });
        upsertGrievanceInState(res.grievance);
        hydrateFromBackend().catch(() => {});
      });
      return;
    }
    setGrievances((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              internalNotes: [
                ...(g.internalNotes || []),
                {
                  id: `note-${Date.now()}`,
                  author: `${currentUser.name} (${currentUser.level ? `L${currentUser.level}` : 'Admin'})`,
                  timestamp: nowIso,
                  text,
                  attachment: attachmentName,
                },
              ],
            }
          : g
      )
    );
  };

  const updateRoutingRule = async (id, field, officerIdOrName) => {
    if (backendConnected) {
      await withLoading('Updating routing rule...', async () => {
        const keyMap = { l1: 'l1OfficerId', l2: 'l2OfficerId', l3: 'l3OfficerId' };
        const officerObj =
          officers.find((o) => o.id === officerIdOrName || o.name === officerIdOrName) ||
          officers[0];
        await apiRequest(`/admin/routing/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ [keyMap[field] || field]: officerObj.id }),
        });
        await hydrateFromBackend();
      });
      return;
    }
    setRoutingTable((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: officerIdOrName } : r))
    );
  };

  const addHoliday = async (date, name) => {
    if (!date || !name) return;
    if (backendConnected) {
      await withLoading('Adding holiday...', async () => {
        await apiRequest('/admin/holidays', {
          method: 'POST',
          body: JSON.stringify({ date, name }),
        });
        await hydrateFromBackend();
      });
      return;
    }
    setHolidays((prev) => [...prev, { id: `hol-${Date.now()}`, date, name }]);
  };

  const removeHoliday = async (id) => {
    if (backendConnected) {
      await withLoading('Removing holiday...', async () => {
        await apiRequest(`/admin/holidays/${id}`, { method: 'DELETE' });
        await hydrateFromBackend();
      });
      return;
    }
    setHolidays((prev) => prev.filter((h) => h.id !== id));
  };

  const addLeave = async (leave) => {
    if (backendConnected) {
      await withLoading('Saving officer leave...', async () => {
        const offObj = officers.find((o) => o.name === leave.officerName || o.id === leave.officerId);
        const altObj = officers.find(
          (o) => o.name === leave.alternateOfficer || o.id === leave.alternateOfficerId
        );
        await apiRequest('/admin/leaves', {
          method: 'POST',
          body: JSON.stringify({
            officerId: offObj?.id || leave.officerId,
            level: offObj?.level || leave.level || 1,
            fromDate: leave.fromDate,
            toDate: leave.toDate,
            alternateOfficerId: altObj?.id || leave.alternateOfficerId,
            reason: leave.reason,
          }),
        });
        await hydrateFromBackend();
      });
      return;
    }
    setLeaves((prev) => [...prev, { id: `lv-${Date.now()}`, ...leave }]);
  };

  const markNotificationRead = async (id) => {
    if (backendConnected) {
      await apiRequest(`/reports/notifications/${id}/read`, { method: 'POST' });
    }
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = async () => {
    if (backendConnected) {
      await apiRequest('/reports/notifications/read-all', { method: 'POST' });
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AppContext.Provider
      value={{
        currentUser,
        loadingSession,
        loadingAction,
        backendConnected,
        nowIso,
        testClockIso,
        grievances,
        visibleGrievances,
        routingTable,
        holidays,
        leaves,
        officers,
        notifications,
        unreadCount,
        auditLogs,
        searchQuery,
        setSearchQuery,
        variantAMode,
        setVariantAMode: toggleVariantAMode,
        loginByEmail,
        switchRole,
        logout,
        setDevClock,
        advanceDevClockHours,
        raiseGrievance,
        acknowledgeGrievance,
        startReview,
        requestInfo,
        contractorReply,
        resolveGrievance,
        acceptResolution,
        reopenGrievance,
        addInternalNote,
        updateRoutingRule,
        addHoliday,
        removeHoliday,
        addLeave,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

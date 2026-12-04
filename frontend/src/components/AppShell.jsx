import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '../context/useApp';
import { DEMO_USERS } from '../data/mockSeed';
import { formatISTDateTime } from '../utils/slaEngine';
import { LoadingOverlay } from './LoadingOverlay';

export default function AppShell({
  breadcrumb = [],
  headerLeft = null,
  headerRight = null,
  children,
}) {
  const {
    currentUser,
    switchRole,
    logout,
    unreadCount,
    visibleGrievances,
    searchQuery,
    setSearchQuery,
    nowIso,
    testClockIso,
    loadingAction,
  } = useApp();

  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const navigate = useNavigate();

  if (!currentUser) return null;

  const isContractor = currentUser.role === 'contractor';
  const isAdmin = currentUser.role === 'admin';
  const isOfficer = !isContractor && !isAdmin;

  const portalLabel = isContractor
    ? 'Contractor Portal'
    : isAdmin
    ? 'Admin & SLA Console'
    : `Officer Workspace (L${currentUser.level || 1})`;

  const assignedCount = visibleGrievances.filter(
    (g) => !['Closed', 'Resolved'].includes(g.status)
  ).length;

  const navItems = isContractor
    ? [
        { to: '/contractor', label: 'Dashboard', icon: 'dashboard', end: true },
        { to: '/contractor/grievances', label: 'My Grievances', icon: 'folder_open' },
        { to: '/contractor/raise', label: 'Raise Grievance', icon: 'add_circle' },
        { to: '/notifications', label: 'Notifications', icon: 'notifications', badge: unreadCount },
        { to: '/reports', label: 'Reports', icon: 'bar_chart' },
        { to: '/help', label: 'Help / Support', icon: 'help' },
      ]
    : isAdmin
    ? [
        { to: '/admin', label: 'Admin & Test Clock', icon: 'admin_panel_settings', end: true },
        { to: '/officer', label: 'All Grievances Queue', icon: 'assignment_ind' },
        { to: '/reports', label: 'SLA Analytics & Reports', icon: 'bar_chart' },
        { to: '/notifications', label: 'Outbox / Notifications', icon: 'notifications', badge: unreadCount },
        { to: '/help', label: 'Help / Support', icon: 'help' },
      ]
    : [
        { to: '/officer', label: 'Dashboard', icon: 'dashboard', end: true },
        { to: '/officer/assigned', label: 'Assigned Grievances', icon: 'assignment_ind', countBadge: assignedCount },
        { to: '/officer/escalated', label: 'Escalated Grievances', icon: 'trending_up' },
        { to: '/notifications', label: 'Notifications', icon: 'notifications', badge: unreadCount },
        { to: '/reports', label: 'Reports', icon: 'bar_chart' },
        { to: '/admin', label: 'SLA & Test Clock', icon: 'schedule' },
        { to: '/help', label: 'Help / Support', icon: 'help' },
      ];

  const handleRoleSwitch = async (userObj) => {
    await switchRole(userObj.id);
    setRoleMenuOpen(false);
    if (userObj.role === 'contractor') navigate('/contractor');
    else if (userObj.role === 'admin') navigate('/admin');
    else navigate('/officer');
  };

  const sidebarContent = (
    <>
      <div className="h-16 px-5 flex items-center justify-between gap-3 border-b border-sidebar-border">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-on-primary shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              account_balance
            </span>
          </div>
          <div className="min-w-0">
            <span className="font-title text-title-md text-on-sidebar block truncate">
              GrievanceHub
            </span>
            <span className="font-label text-label-sm text-sidebar-muted block truncate">
              {portalLabel}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden text-sidebar-muted hover:text-on-sidebar"
          aria-label="Close Menu"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      <nav className="flex-1 p-3 flex flex-col gap-1" aria-label="Primary Navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileNavOpen(false)}
            className={({ isActive }) =>
              isActive
                ? 'flex items-center justify-between gap-3 px-3 py-2.5 rounded bg-primary text-on-primary transition-colors duration-state-change'
                : 'flex items-center justify-between gap-3 px-3 py-2.5 rounded text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar transition-colors duration-state-change'
            }
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                {item.icon}
              </span>
              <span className="font-label text-label-lg truncate">{item.label}</span>
            </span>
            {item.badge > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-error text-on-error text-label-sm font-label tabular-nums">
                {item.badge}
              </span>
            )}
            {item.countBadge !== undefined && (
              <span className="px-1.5 py-0.5 rounded-full bg-sidebar-hover text-on-sidebar text-label-sm tabular-nums">
                {item.countBadge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="p-3 rounded bg-sidebar-hover flex flex-col gap-1">
          {isContractor ? (
            <>
              <span className="font-label text-label-sm text-sidebar-muted">Company Scope</span>
              <span className="font-title text-title-md text-on-sidebar">
                {currentUser.company}
              </span>
              <span className="font-body text-body-sm text-sidebar-muted">
                Packages: {currentUser.packages.join(', ')}
              </span>
            </>
          ) : isOfficer ? (
            <>
              <span className="font-label text-label-sm text-sidebar-muted">
                Assigned Jurisdiction
              </span>
              <span className="font-title text-title-md text-on-sidebar">
                Package {currentUser.packages.join(' & ')}
              </span>
              <span className="font-body text-body-sm text-sidebar-muted">
                {currentUser.level === 1
                  ? 'Ack SLA: 2d • Resolve SLA: 7d'
                  : `Level ${currentUser.level} Resolve SLA: 5d`}
              </span>
            </>
          ) : (
            <>
              <span className="font-label text-label-sm text-sidebar-muted">System Clock (IST)</span>
              <span className="font-mono text-mono-sm text-on-sidebar tabular-nums">
                {formatISTDateTime(nowIso, true)}
              </span>
              <span className="font-body text-body-sm text-sidebar-muted">
                {testClockIso ? 'Dev Test Clock Active' : 'Live IST Clock'}
              </span>
            </>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div className="bg-background text-on-surface font-body min-h-screen flex">
      <LoadingOverlay label={loadingAction} />
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-sidebar text-on-sidebar min-h-screen border-r border-sidebar-border sticky top-0 self-start">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-sidebar/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-sidebar text-on-sidebar min-h-screen flex flex-col border-r border-sidebar-border">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 h-16 bg-surface border-b border-outline-variant px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>

            {headerLeft ? (
              headerLeft
            ) : (
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-body-sm text-on-surface-variant truncate"
              >
                <span>GrievanceHub</span>
                {breadcrumb.map((item, idx) => (
                  <React.Fragment key={idx}>
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      chevron_right
                    </span>
                    {item.to ? (
                      <Link to={item.to} className="hover:text-on-surface">
                        {item.label}
                      </Link>
                    ) : (
                      <span className="text-on-surface font-medium truncate">{item.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Synchronized IST Clock Pill across all logged-in users */}
            {isContractor ? (
              <div
                title="Synchronized Server Time (IST)"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-outline-variant bg-surface-container-low text-label-sm font-mono text-on-surface-variant tabular-nums"
              >
                <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
                  schedule
                </span>
                <span>{formatISTDateTime(nowIso, true)}</span>
              </div>
            ) : (
              <Link
                to="/admin"
                title="Open Dev Test Clock & Admin Console"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-outline-variant bg-surface-container-low text-label-sm font-mono text-on-surface-variant hover:border-primary tabular-nums"
              >
                <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">
                  schedule
                </span>
                <span>{formatISTDateTime(nowIso, true)}</span>
              </Link>
            )}

            {headerRight ? (
              headerRight
            ) : (
              <>
                <div className="relative hidden md:block w-64">
                  <span
                    className="material-symbols-outlined text-outline text-[18px] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  >
                    search
                  </span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search GRV ID or subject..."
                    className="w-full pl-9 pr-3 py-1.5 text-body-sm bg-background border border-outline-variant rounded text-on-surface placeholder:text-outline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary"
                  />
                </div>

                <Link
                  to="/notifications"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-surface text-on-surface-variant border border-outline-variant hover:bg-surface-container-low"
                >
                  <span className="material-symbols-outlined text-[20px]">notifications</span>
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-error text-on-error text-label-sm flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </Link>

                {/* Role Switcher & Profile */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setRoleMenuOpen((o) => !o)}
                    className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded border border-outline-variant bg-surface hover:bg-surface-container-low"
                  >
                    <span className="w-7 h-7 rounded-full bg-primary-container text-on-primary-container font-label text-label-md flex items-center justify-center">
                      {currentUser.initials}
                    </span>
                    <div className="hidden sm:flex flex-col text-left">
                      <span className="font-label text-label-md text-on-surface">
                        {currentUser.name}
                      </span>
                      <span className="font-label text-label-sm text-on-surface-variant">
                        {currentUser.roleLabel}
                      </span>
                    </div>
                    <span
                      className="material-symbols-outlined text-[18px] text-outline"
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </button>

                  {roleMenuOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-surface border border-outline-variant rounded-md shadow-lg p-2 z-30">
                      <div className="px-3 py-1.5 text-label-sm text-outline border-b border-outline-variant mb-1">
                        Switch Demo Role
                      </div>
                      {DEMO_USERS.map((u) => {
                        const active = u.id === currentUser.id;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => handleRoleSwitch(u)}
                            className={`w-full text-left flex items-center justify-between px-3 py-2 rounded font-label text-label-md ${
                              active
                                ? 'bg-primary-container/40 text-primary'
                                : 'hover:bg-surface-container-low text-on-surface'
                            }`}
                          >
                            <span>{u.designation}</span>
                            {active && (
                              <span className="material-symbols-outlined text-[16px]">check</span>
                            )}
                          </button>
                        );
                      })}
                      <div className="border-t border-outline-variant mt-1 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setRoleMenuOpen(false);
                            logout();
                            navigate('/login');
                          }}
                          className="w-full text-left flex items-center gap-2 px-3 py-2 rounded hover:bg-surface-container-low text-error font-label text-label-md"
                        >
                          <span className="material-symbols-outlined text-[16px]">logout</span>
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}


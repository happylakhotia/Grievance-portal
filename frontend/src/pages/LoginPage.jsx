import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoadingOverlay, Spinner } from '../components/LoadingOverlay';
import { useApp } from '../context/useApp';

const ROLE_CARDS = [
  {
    email: 'rajesh.sharma@apcoinfra.in',
    title: 'Contractor',
    subtitle: 'APCO Infratech',
    route: '/contractor',
  },
  {
    email: 'vikram.nair@nhai-pmu.in',
    title: 'L1 Package Eng.',
    subtitle: 'PKG-01 Review',
    route: '/officer',
  },
  {
    email: 'ananya.deshmukh@nhai-pmu.in',
    title: 'L2 Project Director',
    subtitle: 'Escalations',
    route: '/officer',
  },
  {
    email: 'sk.menon@nhai-pmu.in',
    title: 'L3 Chief Engineer',
    subtitle: 'Executive View',
    route: '/officer',
  },
  {
    email: 'admin@nhai-pmu.in',
    title: 'Portal Admin',
    subtitle: 'Routing & Dev Clock',
    route: '/admin',
  },
];

export default function LoginPage() {
  const { loginByEmail, loadingAction } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('rajesh.sharma@apcoinfra.in');
  const [password, setPassword] = useState('••••••••••••');
  const [rememberMe, setRememberMe] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  const navigateForUser = (user) => {
    if (user.role === 'contractor') navigate('/contractor');
    else if (user.role === 'admin') navigate('/admin');
    else navigate('/officer');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (signingIn) return;
    setSigningIn(true);
    try {
      const user = await loginByEmail(email, password);
      navigateForUser(user);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSelectRole = (card) => {
    setEmail(card.email);
  };

  return (
    <div className="bg-background text-on-surface font-body min-h-screen flex flex-col">
      <LoadingOverlay label={signingIn ? loadingAction || 'Signing in...' : null} />
      <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & Infrastructure Illustration Panel */}
        <section className="lg:col-span-6 bg-sidebar text-on-sidebar p-8 lg:p-12 flex flex-col justify-between gap-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-primary flex items-center justify-center text-on-primary">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                account_balance
              </span>
            </div>
            <div>
              <span className="font-title text-title-lg text-on-sidebar block">GrievanceHub</span>
              <span className="font-label text-label-sm text-sidebar-muted">
                Road Infrastructure Redressal Portal
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-6 max-w-lg">
            <div className="bg-surface rounded-lg p-3 border border-sidebar-border overflow-hidden">
              <img
                src="/login_road_illustration.jpg"
                alt="Architectural illustration of highway interchange and bridge infrastructure"
                className="w-full h-64 object-cover rounded"
              />
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-sidebar text-balance">
                Transparent Grievance. Accountable Resolution.
              </h1>
              <p className="font-body text-body-lg text-sidebar-muted text-pretty">
                Centralized SLA-tracked grievance management for road infrastructure contractors,
                package engineers, project directors, and chief engineers.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-4 border-t border-sidebar-border text-sidebar-muted">
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-[18px] text-primary-container"
                aria-hidden="true"
              >
                schedule
              </span>
              <span className="font-body text-body-sm">IST Working-Day SLA Engine</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-[18px] text-primary-container"
                aria-hidden="true"
              >
                verified_user
              </span>
              <span className="font-body text-body-sm">Role-Based Audit Trail</span>
            </div>
          </div>
        </section>

        {/* Right Sign-In & Role Preview Panel */}
        <section className="lg:col-span-6 bg-background p-8 lg:p-12 flex items-center justify-center">
          <div className="w-full max-w-md flex flex-col gap-6">
            <div className="bg-surface border border-outline-variant rounded-lg p-8 shadow-sm flex flex-col gap-6">
              <header className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg text-on-surface">
                  Sign in to GrievanceHub
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Enter your registered project credentials to access your workspace.
                </p>
              </header>

              <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Work Email</span>
                  <div className="relative">
                    <span
                      className="material-symbols-outlined text-outline text-[18px] absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    >
                      mail
                    </span>
                    <input
                      id="login-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      inputMode="email"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface placeholder:text-outline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary focus:ring-2 focus:ring-primary-container"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-on-surface">Password</span>
                    <button
                      type="button"
                      className="font-label text-label-sm text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <span
                      className="material-symbols-outlined text-outline text-[18px] absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    >
                      lock
                    </span>
                    <input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded border border-outline-variant bg-surface text-body-md text-on-surface placeholder:text-outline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus:border-primary focus:ring-2 focus:ring-primary-container"
                    />
                  </div>
                </label>

                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-outline-variant text-primary focus:ring-primary"
                    />
                    <span className="font-body text-body-sm text-on-surface-variant">
                      Remember me for 7 days
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  {signingIn ? (
                    <>
                      <Spinner className="w-4 h-4 text-on-primary" />
                      <span className="font-label text-label-lg">Signing In...</span>
                    </>
                  ) : (
                    <>
                      <span className="font-label text-label-lg">Sign In</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Demo Role-Switching Preview Card */}
            <div className="bg-surface border border-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface">Demo Role Preview</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-info-container text-on-info-container">
                  <span className="font-label text-label-sm">Instant Switch</span>
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                Select a role below to prefill credentials and explore its dedicated dashboard and
                permissions.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ROLE_CARDS.map((card, i) => {
                  const selected = email.toLowerCase() === card.email;
                  return (
                    <button
                      key={card.email}
                      type="button"
                      onClick={() => handleSelectRole(card)}
                      className={`text-left p-2.5 rounded border transition-colors ${
                        i === ROLE_CARDS.length - 1 ? 'col-span-2' : ''
                      } ${
                        selected
                          ? 'border-primary bg-primary-container/30'
                          : 'border-outline-variant hover:border-primary hover:bg-primary-container/30'
                      }`}
                    >
                      <span className="font-label text-label-md text-on-surface block">
                        {card.title}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {card.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}


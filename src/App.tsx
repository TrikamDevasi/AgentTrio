/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ArrowRight, Loader2 } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type AppRoute, TopBar } from './components/layout/TopBar';
import type { CommandItem } from './components/ui/CommandPalette';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { Button } from './components/ui/primitives';
import { ToastRegion, type ToastItem } from './components/ui/ToastRegion';
import { OverviewView } from './components/views/OverviewView';
import type { StudioTab } from './components/views/StudioView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useGenerateEvent } from './hooks/useGenerateEvent';
import {
  ApiError,
  buildBudgetCsv,
  buildPlanMarkdown,
  loadSavedPlans,
  persistSavedPlans,
  plansApi,
  triggerFileDownload,
} from './lib/api';
import { formatMoney, isPlanUnverified } from './lib/format';
import { revalidateEditedPlan } from './lib/planIntegrity';
import { SAMPLE_PLANS } from './lib/samplePlans';
import type {
  AgentStatus,
  BudgetItem,
  ChecklistItem,
  CurrencyCode,
  EventPlanResult,
  ScheduleItem,
} from './types/event';

const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const CreateEventView = lazy(() =>
  import('./components/views/CreateEventView').then((m) => ({ default: m.CreateEventView }))
);
const StudioView = lazy(() =>
  import('./components/views/StudioView').then((m) => ({ default: m.StudioView }))
);
const SavedPlansView = lazy(() =>
  import('./components/views/SavedPlansView').then((m) => ({ default: m.SavedPlansView }))
);
const AgentTheatre = lazy(() =>
  import('./components/agents/AgentTheatre').then((m) => ({ default: m.AgentTheatre }))
);
const CommandPalette = lazy(() =>
  import('./components/ui/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);

const ROUTE_TITLES: Record<AppRoute, string> = {
  overview: 'Agent Trio — Backstage OS Event Planner',
  auth: 'Sign In — Agent Trio',
  create: 'Event Brief Studio — Agent Trio',
  workflow: 'Agent Collaboration Theatre — Agent Trio',
  studio: 'Command Centre — Agent Trio',
  plans: 'Saved Plans — Agent Trio',
};

const PROTECTED_ROUTES = new Set<AppRoute>(['create', 'workflow', 'studio', 'plans']);

function getInitialRoute(): AppRoute {
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'create';
  const hash = window.location.hash.replace('#', '');
  if (
    hash === 'create' ||
    hash === 'studio' ||
    hash === 'workflow' ||
    hash === 'plans' ||
    hash === 'auth' ||
    hash === 'overview'
  ) {
    return hash;
  }
  return 'overview';
}

function RouteFallback() {
  return (
    <div className="panel-card rounded-2xl py-16 px-6 text-center space-y-2 my-4">
      <Loader2 className="w-5 h-5 text-[var(--accent)] animate-spin mx-auto" aria-hidden="true" />
      <p className="text-xs text-[var(--text-muted)]">Loading workspace view…</p>
    </div>
  );
}

function AppShell() {
  const auth = useAuth();
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [pendingRoute, setPendingRoute] = useState<AppRoute | null>(null);
  const [plans, setPlans] = useState<EventPlanResult[]>([]);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [demoPlanId, setDemoPlanId] = useState<string | null>(null);
  const [studioTab, setStudioTab] = useState<StudioTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [justCompletedPlanId, setJustCompletedPlanId] = useState<string | null>(null);
  const [activeCurrency, setActiveCurrency] = useState<CurrencyCode>('USD');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let cancelled = false;
    if (!auth.isAuthenticated || !auth.user) {
      setPlans([]);
      setActivePlanId(null);
      return;
    }

    const userId = auth.user.id;
    plansApi
      .list()
      .then((res) => {
        if (cancelled) return;
        setPlans(res.data);
        setActivePlanId(res.data[0]?.id ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.code === 'SUPABASE_NOT_CONFIGURED') {
          const local = loadSavedPlans(undefined, userId);
          setPlans(local);
          setActivePlanId(local[0]?.id ?? null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [auth.isAuthenticated, auth.user]);

  useEffect(() => {
    document.title = ROUTE_TITLES[route];
  }, [route]);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const onGlobalKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  const navigate = useCallback(
    (next: AppRoute) => {
      if (PROTECTED_ROUTES.has(next) && !auth.loading && !auth.isAuthenticated) {
        setPendingRoute(next);
        setRoute('auth');
        window.history.replaceState(null, '', '#auth');
        return;
      }
      if (next === 'auth' && auth.isAuthenticated) {
        const dest = pendingRoute && pendingRoute !== 'auth' ? pendingRoute : 'create';
        setPendingRoute(null);
        setRoute(dest);
        window.history.replaceState(null, '', `#${dest}`);
        return;
      }
      setRoute(next);
      window.history.replaceState(null, '', `#${next}`);
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
      requestAnimationFrame(() => {
        mainRef.current?.focus({ preventScroll: true });
      });
    },
    [auth.isAuthenticated, auth.loading, pendingRoute]
  );

  const handlePlanCreated = useCallback(
    (newPlan: EventPlanResult) => {
      setDemoPlanId(null);
      let localSaveFailed = false;
      setPlans((prev) => {
        const next = [newPlan, ...prev];
        if (auth.user) {
          const saveRes = persistSavedPlans(next, undefined, auth.user.id);
          localSaveFailed = !saveRes.ok;
        }
        return next;
      });
      setActivePlanId(newPlan.id);
      setJustCompletedPlanId(newPlan.id);

      plansApi.save(newPlan).catch((err) => {
        if (err instanceof ApiError && err.code === 'SUPABASE_NOT_CONFIGURED' && localSaveFailed) {
          pushToast(
            'Plan generated, but browser storage is unavailable—export Markdown/CSV to keep a copy.',
            'warning'
          );
        }
      });

      const isUnresolved = newPlan.riskReport.verdict === 'Unresolved Issues';
      pushToast(
        isUnresolved
          ? 'Plan saved with unresolved audit warnings—review Red Team Report.'
          : 'Event plan verified and saved.',
        isUnresolved ? 'warning' : 'success'
      );
    },
    [auth.user, pushToast]
  );

  const generator = useGenerateEvent(handlePlanCreated);

  const liveStatusMessage = useMemo(() => {
    if (generator.stage === 'idle') return '';
    if (generator.stage === 'completed') {
      return 'Audited event plan is ready to open in Command Centre.';
    }
    if (generator.stage === 'error') {
      return generator.error ? `Agent run interrupted: ${generator.error}` : 'Agent run interrupted.';
    }
    const stageLabels: Record<string, string> = {
      mastermind: 'Mastermind is decomposing constraints and assigning tasks.',
      'workhorse-draft': 'Workhorse is drafting schedule, budget split, and checklist.',
      'devils-advocate': "Devil's Advocate is auditing the draft plan.",
      'workhorse-revision': 'Workhorse is revising the plan against audit feedback.',
      'final-verification': "Devil's Advocate is performing Round 2 verification.",
    };
    return stageLabels[generator.stage] ?? '';
  }, [generator.stage, generator.error]);

  const activePlan = useMemo(() => {
    if (demoPlanId) {
      return SAMPLE_PLANS.find((p) => p.id === demoPlanId) ?? null;
    }
    return plans.find((p) => p.id === activePlanId) ?? plans[0] ?? null;
  }, [plans, activePlanId, demoPlanId]);

  const updateActivePlan = useCallback(
    (updater: (plan: EventPlanResult) => EventPlanResult) => {
      if (!activePlan) return;
      if (activePlan.source === 'sample') {
        pushToast('Sample demo plans are read-only examples. Create an Event Brief to edit.', 'info');
        return;
      }
      const nextPlan = updater(activePlan);
      setPlans((prev) => {
        const nextList = prev.map((p) => (p.id === activePlan.id ? nextPlan : p));
        if (auth.user) {
          persistSavedPlans(nextList, undefined, auth.user.id);
        }
        return nextList;
      });
      plansApi.update(nextPlan).catch(() => {
        // Fallback already persisted per user in localStorage if Supabase is not configured
      });
    },
    [activePlan, auth.user, pushToast]
  );

  const handleScheduleChange = useCallback(
    (nextSchedule: ScheduleItem[]) => {
      updateActivePlan((p) => revalidateEditedPlan({ ...p, schedule: nextSchedule }));
    },
    [updateActivePlan]
  );

  const handleBudgetChange = useCallback(
    (nextBudget: BudgetItem[]) => {
      updateActivePlan((p) => revalidateEditedPlan({ ...p, budget: nextBudget }));
    },
    [updateActivePlan]
  );

  const handleChecklistChange = useCallback(
    (nextChecklist: ChecklistItem[]) => {
      updateActivePlan((p) => {
        const structureChanged = nextChecklist.length !== p.checklist.length;
        const updated = { ...p, checklist: nextChecklist };
        return structureChanged ? revalidateEditedPlan(updated) : updated;
      });
    },
    [updateActivePlan]
  );

  const handleOpenPlan = useCallback(
    (planId: string, initialTab: StudioTab = 'overview') => {
      setDemoPlanId(null);
      setActivePlanId(planId);
      setStudioTab(initialTab);
      navigate('studio');
    },
    [navigate]
  );

  const handleOpenDemo = useCallback(
    (planId: string) => {
      setDemoPlanId(planId);
      setStudioTab('overview');
      navigate('studio');
    },
    [navigate]
  );

  const handleDeletePlan = useCallback(
    (planId: string) => {
      setPlans((prev) => {
        const next = prev.filter((p) => p.id !== planId);
        if (activePlanId === planId) {
          setActivePlanId(next[0]?.id ?? null);
        }
        if (auth.user) {
          persistSavedPlans(next, undefined, auth.user.id);
        }
        return next;
      });
      plansApi.remove(planId).catch(() => {});
      pushToast('Removed event plan from your workspace.', 'info');
    },
    [activePlanId, auth.user, pushToast]
  );

  const handleLogout = useCallback(async () => {
    await auth.logout();
    setPlans([]);
    setActivePlanId(null);
    setDemoPlanId(null);
    setPendingRoute(null);
    navigate('overview');
    pushToast('Signed out cleanly.', 'info');
  }, [auth, navigate, pushToast]);

  const commandItems: CommandItem[] = useMemo(() => {
    const items: CommandItem[] = [
      {
        id: 'nav-overview',
        group: 'Navigation',
        label: 'Open Overview',
        hint: 'Landing',
        onSelect: () => navigate('overview'),
      },
      {
        id: 'nav-create',
        group: 'Navigation',
        label: 'Create Event Brief',
        hint: 'Studio',
        onSelect: () => {
          setJustCompletedPlanId(null);
          navigate('create');
        },
      },
      {
        id: 'nav-workflow',
        group: 'Navigation',
        label: 'Explore Agent Workflow',
        hint: 'Theatre',
        onSelect: () => navigate('workflow'),
      },
      {
        id: 'nav-plans',
        group: 'Navigation',
        label: 'Open Saved Plans',
        hint: `${plans.length} plans`,
        onSelect: () => navigate('plans'),
      },
    ];

    if (activePlan) {
      items.push(
        {
          id: 'studio-overview',
          group: 'Command Centre',
          label: `View Overview — ${activePlan.input.title}`,
          onSelect: () => handleOpenPlan(activePlan.id, 'overview'),
        },
        {
          id: 'studio-agents',
          group: 'Command Centre',
          label: 'View Agent Workflow & Handoffs',
          onSelect: () => handleOpenPlan(activePlan.id, 'agents'),
        },
        {
          id: 'studio-schedule',
          group: 'Command Centre',
          label: 'View Run of Show Schedule',
          hint: `${activePlan.schedule.length} blocks`,
          onSelect: () => handleOpenPlan(activePlan.id, 'schedule'),
        },
        {
          id: 'studio-budget',
          group: 'Command Centre',
          label: 'View Budget Intelligence Canvas',
          hint: formatMoney(activePlan.input.budget, activePlan.input.currency),
          onSelect: () => handleOpenPlan(activePlan.id, 'budget'),
        },
        {
          id: 'studio-checklist',
          group: 'Command Centre',
          label: 'View Production Checklist Board',
          hint: `${activePlan.checklist.length} tasks`,
          onSelect: () => handleOpenPlan(activePlan.id, 'checklist'),
        },
        {
          id: 'studio-risks',
          group: 'Command Centre',
          label: 'View Red Team Audit Report',
          hint: activePlan.riskReport.verdict,
          onSelect: () => handleOpenPlan(activePlan.id, 'risks'),
        },
        {
          id: 'export-md',
          group: 'Exports',
          label: 'Download Production Plan (.md)',
          onSelect: () => {
            triggerFileDownload(
              `${activePlan.input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'event-plan'}.md`,
              buildPlanMarkdown(activePlan),
              'text/markdown;charset=utf-8'
            );
            pushToast('Exported production plan Markdown.', 'success');
          },
        },
        {
          id: 'export-csv',
          group: 'Exports',
          label: 'Download Budget Ledger (.csv)',
          onSelect: () => {
            triggerFileDownload(
              `${activePlan.input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'event-budget'}.csv`,
              buildBudgetCsv(activePlan),
              'text/csv;charset=utf-8'
            );
            pushToast('Exported budget CSV.', 'success');
          },
        }
      );
    }

    return items;
  }, [activePlan, plans.length, navigate, handleOpenPlan, pushToast]);

  const inspectWorkflowData = useMemo(() => {
    if (generator.isRunning || generator.stage !== 'idle') {
      return {
        mode: 'live' as const,
        stage: generator.stage,
        agentStatuses: generator.agentStatuses,
        mastermind: generator.mastermindPreview,
        revision: generator.revisionPreview,
        findings: undefined,
        verdict: undefined,
        currency: activeCurrency,
        activityLog: generator.activityLog,
      };
    }

    if (activePlan) {
      const daStatus: AgentStatus = isPlanUnverified(activePlan.riskReport.verdict)
        ? 'error'
        : 'completed';
      return {
        mode: 'plan' as const,
        stage: 'completed' as const,
        agentStatuses: {
          mastermind: 'completed' as const,
          workhorse: 'completed' as const,
          'devils-advocate': daStatus,
        },
        mastermind: activePlan.mastermind,
        revision: activePlan.riskReport.revisionHistory[0] ?? null,
        findings: activePlan.riskReport.findings,
        verdict: activePlan.riskReport.verdict,
        currency: activePlan.input.currency,
        scheduleCount: activePlan.schedule.length,
        budgetCount: activePlan.budget.length,
        checklistCount: activePlan.checklist.length,
        activityLog: activePlan.activityLog,
      };
    }

    return {
      mode: 'idle' as const,
      stage: 'idle' as const,
      agentStatuses: generator.agentStatuses,
      mastermind: null,
      revision: null,
      findings: undefined,
      verdict: undefined,
      currency: 'USD' as const,
      activityLog: [],
    };
  }, [generator, activePlan, activeCurrency]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>

        <TopBar
          activeRoute={route}
          onNavigate={navigate}
          onOpenCommandPalette={() => setCmdOpen(true)}
          isGenerating={generator.isRunning}
          user={auth.user}
          onLogout={handleLogout}
        />

        <div className="sr-only" role="status" aria-live="polite">
          {liveStatusMessage}
        </div>

        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10"
        >
          <ErrorBoundary onReset={() => navigate('overview')}>
            <Suspense fallback={<RouteFallback />}>
              {/* Route: Overview */}
              {route === 'overview' && (
                <OverviewView
                  userPlans={plans}
                  demoPlans={SAMPLE_PLANS}
                  onStartPlanning={() => {
                    setJustCompletedPlanId(null);
                    navigate('create');
                  }}
                  onExploreWorkflow={() => navigate('workflow')}
                  onInspectPlan={(planId) => handleOpenPlan(planId, 'overview')}
                  onInspectDemo={handleOpenDemo}
                />
              )}

              {/* Session Verification Gate for Protected Routes */}
              {PROTECTED_ROUTES.has(route) && auth.loading && (
                <div className="panel-card rounded-2xl py-20 px-6 text-center space-y-3 max-w-md mx-auto my-8">
                  <Loader2
                    className="w-6 h-6 text-[var(--accent)] animate-spin mx-auto"
                    aria-hidden="true"
                  />
                  <div className="font-display text-2xl text-[var(--text-primary)]">
                    Verifying session…
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Confirming your authenticated workspace with the server.
                  </p>
                </div>
              )}

              {/* Route: Auth Page (or Unauthenticated Protected Route Redirect) */}
              {(route === 'auth' ||
                (PROTECTED_ROUTES.has(route) && !auth.loading && !auth.isAuthenticated)) &&
                !auth.isAuthenticated && (
                  <AuthPage
                    redirectNotice={
                      PROTECTED_ROUTES.has(route) || pendingRoute
                        ? 'Sign in or create an account to access your Event Brief Studio and saved productions.'
                        : undefined
                    }
                    onSuccess={() => {
                      const target =
                        pendingRoute && pendingRoute !== 'auth'
                          ? pendingRoute
                          : PROTECTED_ROUTES.has(route)
                            ? route
                            : 'create';
                      setPendingRoute(null);
                      setRoute(target);
                      window.history.replaceState(null, '', `#${target}`);
                    }}
                  />
                )}

              {route === 'auth' && auth.isAuthenticated && (
                <OverviewView
                  userPlans={plans}
                  demoPlans={SAMPLE_PLANS}
                  onStartPlanning={() => navigate('create')}
                  onExploreWorkflow={() => navigate('workflow')}
                  onInspectPlan={(planId) => handleOpenPlan(planId, 'overview')}
                  onInspectDemo={handleOpenDemo}
                />
              )}

              {/* Route: Create Event */}
              {route === 'create' && auth.isAuthenticated && (
                <CreateEventView
                  activePlan={activePlan}
                  justCompletedPlanId={justCompletedPlanId}
                  liveStatusMessage={liveStatusMessage}
                  generator={generator}
                  onCurrencyChange={setActiveCurrency}
                  onSubmitBrief={(input) => {
                    setJustCompletedPlanId(null);
                    generator.generate(input);
                  }}
                  onResetStream={() => {
                    setJustCompletedPlanId(null);
                    generator.reset();
                  }}
                  onOpenPlan={(planId) => handleOpenPlan(planId, 'overview')}
                />
              )}

              {/* Route: Dedicated Agent Workflow Theatre */}
              {route === 'workflow' && auth.isAuthenticated && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="space-y-1">
                      <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                        Live &amp; Recorded Execution Graph
                      </div>
                      <h1 className="font-display text-3xl sm:text-4xl text-[var(--text-primary)]">
                        Agent Collaboration Theatre
                      </h1>
                      <p className="text-sm text-[var(--text-muted)] max-w-[64ch]">
                        {inspectWorkflowData.mode === 'live'
                          ? 'Streaming live collaboration updates from Mastermind, Workhorse, and Devil’s Advocate.'
                          : activePlan
                            ? `Inspecting recorded execution trace for "${activePlan.input.title}".`
                            : 'Submit an event brief to observe live agent collaboration.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {activePlan && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleOpenPlan(activePlan.id, 'overview')}
                        >
                          <span>Open in Command Centre</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                      )}
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setJustCompletedPlanId(null);
                          navigate('create');
                        }}
                      >
                        Run New Brief
                      </Button>
                    </div>
                  </div>

                  <AgentTheatre {...inspectWorkflowData} />
                </div>
              )}

              {/* Route: Event Command Centre */}
              {route === 'studio' && auth.isAuthenticated && (
                <StudioView
                  activePlan={activePlan}
                  studioTab={studioTab}
                  sidebarCollapsed={sidebarCollapsed}
                  onSelectTab={setStudioTab}
                  onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
                  onCreateNew={() => {
                    setJustCompletedPlanId(null);
                    navigate('create');
                  }}
                  onScheduleChange={handleScheduleChange}
                  onBudgetChange={handleBudgetChange}
                  onChecklistChange={handleChecklistChange}
                  onToast={(msg) => pushToast(msg, 'success')}
                />
              )}

              {/* Route: Saved Plans */}
              {route === 'plans' && auth.isAuthenticated && (
                <SavedPlansView
                  plans={plans}
                  activePlanId={activePlan?.id ?? null}
                  onOpenPlan={(planId) => handleOpenPlan(planId, 'overview')}
                  onDeletePlan={handleDeletePlan}
                  onCreateNew={() => {
                    setJustCompletedPlanId(null);
                    navigate('create');
                  }}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </main>

        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] mt-14">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <span className="font-display text-base text-[var(--text-primary)]">Agent Trio</span>
              <span aria-hidden="true">·</span>
              <span>Backstage OS Event Production</span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="text-[var(--agent-mastermind)]">Mastermind</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#9B6B1E]">Workhorse</span>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--agent-advocate)]">Devil&apos;s Advocate</span>
            </div>
          </div>
        </footer>

        {cmdOpen && (
          <Suspense fallback={null}>
            <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} commands={commandItems} />
          </Suspense>
        )}
        <ToastRegion toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

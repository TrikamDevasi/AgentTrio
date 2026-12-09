/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
  Wallet,
  Workflow,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AgentTheatre } from './components/agents/AgentTheatre';
import { EventBriefPreview, type LiveBriefDraft } from './components/event/EventBriefPreview';
import { EventDetails } from './components/event/EventDetails';
import { EventForm } from './components/event/EventForm';
import { type AppRoute, TopBar } from './components/layout/TopBar';
import { BudgetBreakdown } from './components/plan/BudgetBreakdown';
import { EventChecklist } from './components/plan/EventChecklist';
import { EventSchedule } from './components/plan/EventSchedule';
import { RiskReport } from './components/plan/RiskReport';
import { CommandPalette, type CommandItem } from './components/ui/CommandPalette';
import { Button, EmptyState, StatusBadge } from './components/ui/primitives';
import { ToastRegion, type ToastItem } from './components/ui/ToastRegion';
import { OverviewView } from './components/views/OverviewView';
import { SavedPlansView } from './components/views/SavedPlansView';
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
import { calculateBudgetMetrics, formatDateLong, formatMoney } from './lib/format';
import { UI_TRANSITION } from './lib/motion';
import { revalidateEditedPlan } from './lib/planIntegrity';
import { SAMPLE_PLANS } from './lib/samplePlans';
import { AuthPage } from './pages/AuthPage';
import type {
  AgentStatus,
  BudgetItem,
  ChecklistItem,
  EventPlanResult,
  ScheduleItem,
} from './types/event';

type StudioTab = 'overview' | 'agents' | 'schedule' | 'budget' | 'checklist' | 'risks';

const ROUTE_TITLES: Record<AppRoute, string> = {
  overview: 'Agent Trio — Backstage OS Event Planner',
  auth: 'Sign In — Agent Trio',
  create: 'Event Brief Studio — Agent Trio',
  workflow: 'Agent Collaboration Theatre — Agent Trio',
  studio: 'Command Centre — Agent Trio',
  plans: 'Saved Plans — Agent Trio',
};

const PROTECTED_ROUTES = new Set<AppRoute>(['create', 'workflow', 'studio', 'plans']);

const DEFAULT_DRAFT: LiveBriefDraft = {
  title: '',
  eventType: 'College Fest',
  date: '',
  startTime: '09:00',
  endTime: '17:30',
  budget: '',
  currency: 'USD',
  guests: '',
  venue: '',
  notes: '',
};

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
  const [liveDraft, setLiveDraft] = useState<LiveBriefDraft>(DEFAULT_DRAFT);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const mainRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
      setPlans((prev) => {
        const next = [newPlan, ...prev];
        if (auth.user) {
          persistSavedPlans(next, undefined, auth.user.id);
        }
        return next;
      });
      setActivePlanId(newPlan.id);
      setJustCompletedPlanId(newPlan.id);

      plansApi.save(newPlan).catch((err) => {
        if (err instanceof ApiError && err.code === 'SUPABASE_NOT_CONFIGURED' && auth.user) {
          const saveRes = persistSavedPlans([newPlan, ...plans], undefined, auth.user.id);
          if (!saveRes.ok) {
            pushToast(
              'Plan generated, but browser storage is unavailable—export Markdown/CSV to keep a copy.',
              'warning'
            );
          }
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
    [auth.user, plans, pushToast]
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

  const handleScheduleChange = (nextSchedule: ScheduleItem[]) => {
    updateActivePlan((p) => revalidateEditedPlan({ ...p, schedule: nextSchedule }));
  };

  const handleBudgetChange = (nextBudget: BudgetItem[]) => {
    updateActivePlan((p) => revalidateEditedPlan({ ...p, budget: nextBudget }));
  };

  const handleChecklistChange = (nextChecklist: ChecklistItem[]) => {
    updateActivePlan((p) => {
      const structureChanged = nextChecklist.length !== p.checklist.length;
      const updated = { ...p, checklist: nextChecklist };
      return structureChanged ? revalidateEditedPlan(updated) : updated;
    });
  };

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

  const handleDeletePlan = (planId: string) => {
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
  };

  const handleLogout = async () => {
    await auth.logout();
    setPlans([]);
    setActivePlanId(null);
    setDemoPlanId(null);
    setPendingRoute(null);
    navigate('overview');
    pushToast('Signed out cleanly.', 'info');
  };

  const STUDIO_TABS: {
    id: StudioTab;
    label: string;
    count?: string;
    Icon: typeof LayoutDashboard;
  }[] = activePlan
    ? [
        { id: 'overview', label: 'Event Overview', Icon: LayoutDashboard },
        { id: 'agents', label: 'Agent Workflow', Icon: Workflow },
        {
          id: 'schedule',
          label: 'Schedule',
          count: String(activePlan.schedule.length),
          Icon: CalendarClock,
        },
        {
          id: 'budget',
          label: 'Budget Split',
          count: String(activePlan.budget.length),
          Icon: Wallet,
        },
        {
          id: 'checklist',
          label: 'Checklist',
          count: `${activePlan.checklist.filter((c) => c.completed).length}/${activePlan.checklist.length}`,
          Icon: ClipboardCheck,
        },
        {
          id: 'risks',
          label: 'Audit Report',
          count: String(activePlan.riskReport.findings.length),
          Icon: ShieldAlert,
        },
      ]
    : [];

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const total = STUDIO_TABS.length;
    if (total === 0) return;

    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (index + 1) % total;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (index - 1 + total) % total;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = total - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const targetTab = STUDIO_TABS[nextIndex];
      setStudioTab(targetTab.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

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

  const stageBannerKey = generator.error
    ? 'error'
    : generator.isRunning
      ? 'loading'
      : justCompletedPlanId && generator.stage === 'completed'
        ? 'results'
        : 'idle';

  const completedChecklistCount = activePlan
    ? activePlan.checklist.filter((c) => c.completed).length
    : 0;
  const budgetMetrics = activePlan
    ? calculateBudgetMetrics(activePlan.budget, activePlan.input.budget, activePlan.input.guests)
    : null;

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
        currency: liveDraft.currency,
        activityLog: generator.activityLog,
      };
    }

    if (activePlan) {
      const daStatus: AgentStatus =
        activePlan.riskReport.verdict === 'Unresolved Issues' ||
        activePlan.riskReport.verdict === 'Needs Revision'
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
  }, [generator, activePlan, liveDraft.currency]);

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
              <Loader2 className="w-6 h-6 text-[var(--accent)] animate-spin mx-auto" aria-hidden="true" />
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

          {/* Route: Create Event — Event Brief Studio + Live Preview + Live Theatre */}
          {route === 'create' && auth.isAuthenticated && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Production Intake
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl text-[var(--text-primary)] leading-tight">
                    Configure Brief &amp; Dispatch Team
                  </h1>
                </div>
                {activePlan && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenPlan(activePlan.id, 'overview')}
                  >
                    <span>Open Latest in Command Centre</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7">
                  <EventForm
                    isRunning={generator.isRunning}
                    onDraftChange={setLiveDraft}
                    onSubmit={(input) => {
                      setJustCompletedPlanId(null);
                      generator.generate(input);
                    }}
                    onResetStream={() => {
                      setJustCompletedPlanId(null);
                      generator.reset();
                    }}
                  />
                </div>

                <div className="lg:col-span-5 space-y-5">
                  <EventBriefPreview draft={liveDraft} stage={generator.stage} />
                </div>
              </div>

              {/* Live Collaboration Theatre Banner & Graph when running, completed, or errored */}
              <AnimatePresence mode="wait">
                {stageBannerKey === 'error' && generator.error && (
                  <motion.div
                    key="state-error"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={UI_TRANSITION}
                    role="alert"
                    className="bg-[var(--status-error-bg)] border border-[var(--status-error-border)] rounded-2xl p-4 sm:p-5 flex items-start gap-3"
                  >
                    <AlertTriangle
                      className="w-5 h-5 text-[var(--status-error)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1 text-sm min-w-0">
                      <div className="font-semibold text-[var(--status-error)]">
                        Agent Run Interrupted
                      </div>
                      <p className="text-xs text-[var(--text-primary)] leading-relaxed break-words">
                        {generator.error}
                      </p>
                    </div>
                  </motion.div>
                )}

                {stageBannerKey === 'loading' && (
                  <motion.div
                    key="state-loading"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={UI_TRANSITION}
                    className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex items-center gap-3">
                      <Loader2
                        className="w-4 h-4 text-[var(--accent)] animate-spin shrink-0"
                        aria-hidden="true"
                      />
                      <div className="text-xs sm:text-sm font-medium text-[var(--text-primary)]">
                        {liveStatusMessage || 'Agents are collaborating on your event plan…'}
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => generator.reset()}>
                      Cancel Run
                    </Button>
                  </motion.div>
                )}

                {stageBannerKey === 'results' && justCompletedPlanId && (
                  <motion.div
                    key="state-results"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={UI_TRANSITION}
                    className="bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex items-start gap-3">
                      <CheckCircle2
                        className="w-5 h-5 text-[var(--status-success)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          Multi-agent event plan completed
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          Open the Command Centre to review Run of Show, Budget Canvas, Checklist, and Audit Report.
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="neutral"
                      size="sm"
                      onClick={() => handleOpenPlan(justCompletedPlanId, 'overview')}
                    >
                      <span>Open Command Centre</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>

              {(generator.isRunning ||
                generator.activityLog.length > 0 ||
                generator.stage !== 'idle') && (
                <AgentTheatre
                  stage={generator.stage}
                  agentStatuses={generator.agentStatuses}
                  mastermind={generator.mastermindPreview}
                  revision={generator.revisionPreview}
                  currency={liveDraft.currency}
                  activityLog={generator.activityLog}
                />
              )}
            </div>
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
            <div className="space-y-6">
              {!activePlan ? (
                <EmptyState
                  title="No event production selected"
                  description="Create a new event brief to generate an audited schedule, budget split, and checklist."
                  action={
                    <Button variant="primary" size="md" onClick={() => navigate('create')}>
                      Create Event Brief
                    </Button>
                  }
                />
              ) : (
                <>
                  <EventDetails
                    plan={activePlan}
                    onCreateNew={() => {
                      setJustCompletedPlanId(null);
                      navigate('create');
                    }}
                    onExport={(msg) => pushToast(msg, 'success')}
                  />

                  <div className="flex flex-col lg:flex-row gap-6 items-start">
                    {/* Collapsible Desktop Workspace Sidebar */}
                    <aside
                      aria-label="Command Centre sections"
                      className={`hidden lg:flex flex-col shrink-0 panel-card rounded-2xl p-2.5 transition-[width] duration-200 ${
                        sidebarCollapsed ? 'w-16' : 'w-60'
                      }`}
                    >
                      <div className="flex items-center justify-between px-2 py-1.5 mb-1">
                        {!sidebarCollapsed && (
                          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)] font-semibold">
                            Workspace
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setSidebarCollapsed((c) => !c)}
                          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer ml-auto"
                        >
                          {sidebarCollapsed ? (
                            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      <div role="tablist" aria-orientation="vertical" className="space-y-1">
                        {STUDIO_TABS.map((tab, idx) => {
                          const selected = studioTab === tab.id;
                          const Icon = tab.Icon;
                          return (
                            <button
                              key={tab.id}
                              id={`studio-tab-${tab.id}`}
                              ref={(el) => {
                                tabRefs.current[idx] = el;
                              }}
                              role="tab"
                              type="button"
                              tabIndex={selected ? 0 : -1}
                              aria-selected={selected}
                              aria-controls={`studio-panel-${tab.id}`}
                              title={sidebarCollapsed ? tab.label : undefined}
                              onClick={() => setStudioTab(tab.id)}
                              onKeyDown={(e) => handleTabKeyDown(e, idx)}
                              className={`w-full px-2.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2.5 cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[var(--text-primary)] text-white shadow-[var(--shadow-control)]'
                                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
                              }`}
                            >
                              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                              {!sidebarCollapsed && (
                                <>
                                  <span className="flex-1 text-left truncate">{tab.label}</span>
                                  {tab.count && (
                                    <span
                                      className={`font-mono text-[11px] tabular-nums ${
                                        selected ? 'text-white/75' : 'text-[var(--text-caption)]'
                                      }`}
                                    >
                                      {tab.count}
                                    </span>
                                  )}
                                </>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </aside>

                    {/* Mobile/Tablet Horizontal Section Bar */}
                    <div
                      role="tablist"
                      aria-label="Event plan deliverables"
                      className="lg:hidden w-full scroll-region filter-group rounded-xl"
                    >
                      {STUDIO_TABS.map((tab) => {
                        const selected = studioTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            role="tab"
                            type="button"
                            aria-selected={selected}
                            onClick={() => setStudioTab(tab.id)}
                            className={`px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                              selected
                                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-control)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            <span>{tab.label}</span>
                            {tab.count && (
                              <span className="font-mono text-[11px] tabular-nums text-[var(--text-caption)]">
                                {tab.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Active Command Centre Deliverable Panel */}
                    <div
                      id={`studio-panel-${studioTab}`}
                      role="tabpanel"
                      aria-labelledby={`studio-tab-${studioTab}`}
                      className="flex-1 min-w-0 w-full"
                    >
                      {studioTab === 'overview' && budgetMetrics && (
                        <div className="space-y-6">
                          {/* Executive Production Dossier Summary */}
                          <section className="panel-card rounded-2xl p-5 sm:p-6 space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                              <div>
                                <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--agent-mastermind)] font-semibold">
                                  Executive Production Summary
                                </div>
                                <h2 className="font-display text-2xl sm:text-3xl text-[var(--text-primary)] mt-0.5">
                                  Mastermind Strategy &amp; Key Constraints
                                </h2>
                              </div>
                              <StatusBadge tone="neutral">
                                {formatDateLong(activePlan.input.date)}
                              </StatusBadge>
                            </div>

                            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-[75ch]">
                              {activePlan.mastermind.strategySummary}
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-2">
                                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                                  Hard Production Constraints
                                </div>
                                <ul className="list-disc pl-4 space-y-1.5 text-xs text-[var(--text-secondary)]">
                                  {activePlan.mastermind.keyConstraints.map((c, idx) => (
                                    <li key={idx} className="leading-relaxed">
                                      {c}
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4 space-y-3 text-xs">
                                <div>
                                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] mb-1">
                                    Budget Directive
                                  </div>
                                  <p className="text-[var(--text-secondary)] leading-relaxed">
                                    {activePlan.mastermind.budgetGuideline}
                                  </p>
                                </div>
                                <div className="border-t border-[var(--border-subtle)] pt-3">
                                  <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] mb-1">
                                    Timing Directive
                                  </div>
                                  <p className="text-[var(--text-secondary)] leading-relaxed">
                                    {activePlan.mastermind.timingGuideline}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </section>

                          {/* Quick Deep-Dive Jump Row */}
                          <div className="panel-card rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
                            <button
                              type="button"
                              onClick={() => setStudioTab('schedule')}
                              className="p-5 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer space-y-1.5"
                            >
                              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                                Run of Show
                              </div>
                              <div className="text-base font-semibold text-[var(--text-primary)]">
                                {activePlan.schedule.length} scheduled blocks
                              </div>
                              <div className="text-xs text-[var(--accent)] font-medium inline-flex items-center gap-1">
                                Inspect Timeline <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setStudioTab('budget')}
                              className="p-5 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer space-y-1.5"
                            >
                              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                                Budget Canvas
                              </div>
                              <div className="text-base font-semibold text-[var(--text-primary)] tabular-nums">
                                {formatMoney(budgetMetrics.totalAllocated, activePlan.input.currency)} allocated
                              </div>
                              <div className="text-xs text-[var(--accent)] font-medium inline-flex items-center gap-1">
                                Adjust Splits <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setStudioTab('checklist')}
                              className="p-5 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer space-y-1.5"
                            >
                              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                                Checklist Board
                              </div>
                              <div className="text-base font-semibold text-[var(--text-primary)] tabular-nums">
                                {completedChecklistCount} / {activePlan.checklist.length} done
                              </div>
                              <div className="text-xs text-[var(--accent)] font-medium inline-flex items-center gap-1">
                                Open Kanban <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </div>
                            </button>
                          </div>
                        </div>
                      )}

                      {studioTab === 'agents' && (
                        <AgentTheatre
                          stage="completed"
                          agentStatuses={{
                            mastermind: 'completed',
                            workhorse: 'completed',
                            'devils-advocate':
                              activePlan.riskReport.verdict === 'Unresolved Issues' ||
                              activePlan.riskReport.verdict === 'Needs Revision'
                                ? 'error'
                                : 'completed',
                          }}
                          mastermind={activePlan.mastermind}
                          revision={activePlan.riskReport.revisionHistory[0] ?? null}
                          findings={activePlan.riskReport.findings}
                          verdict={activePlan.riskReport.verdict}
                          currency={activePlan.input.currency}
                          scheduleCount={activePlan.schedule.length}
                          budgetCount={activePlan.budget.length}
                          checklistCount={activePlan.checklist.length}
                          activityLog={activePlan.activityLog}
                        />
                      )}

                      {studioTab === 'schedule' && (
                        <EventSchedule
                          items={activePlan.schedule}
                          onChange={handleScheduleChange}
                        />
                      )}

                      {studioTab === 'budget' && (
                        <BudgetBreakdown
                          items={activePlan.budget}
                          totalBudget={activePlan.input.budget}
                          currency={activePlan.input.currency}
                          guests={activePlan.input.guests}
                          onChange={handleBudgetChange}
                        />
                      )}

                      {studioTab === 'checklist' && (
                        <EventChecklist
                          planId={activePlan.id}
                          items={activePlan.checklist}
                          onChange={handleChecklistChange}
                        />
                      )}

                      {studioTab === 'risks' && <RiskReport plan={activePlan} />}
                    </div>
                  </div>
                </>
              )}
            </div>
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

        <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} commands={commandItems} />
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

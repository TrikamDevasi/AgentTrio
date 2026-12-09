/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AlertTriangle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AgentActivity } from './components/agents/AgentActivity';
import { AgentCard } from './components/agents/AgentCard';
import { AgentProgress } from './components/agents/AgentProgress';
import { EventDetails } from './components/event/EventDetails';
import { EventForm } from './components/event/EventForm';
import { type AppRoute, TopBar } from './components/layout/TopBar';
import { BudgetBreakdown } from './components/plan/BudgetBreakdown';
import { EventChecklist } from './components/plan/EventChecklist';
import { EventSchedule } from './components/plan/EventSchedule';
import { RiskReport } from './components/plan/RiskReport';
import { Button, EmptyState } from './components/ui/primitives';
import { OverviewView } from './components/views/OverviewView';
import { SavedPlansView } from './components/views/SavedPlansView';
import { useGenerateEvent } from './hooks/useGenerateEvent';
import { loadSavedPlans, persistSavedPlans } from './lib/api';
import { UI_TRANSITION } from './lib/motion';
import type { BudgetItem, ChecklistItem, EventPlanResult, ScheduleItem } from './types/event';

type StudioTab = 'schedule' | 'budget' | 'checklist' | 'risks' | 'agents';

const ROUTE_TITLES: Record<AppRoute, string> = {
  overview: 'Agent Trio — AI Event Planner',
  create: 'Create Event — Agent Trio',
  studio: 'Plan Studio — Agent Trio',
  plans: 'Saved Plans — Agent Trio',
};

function getInitialRoute(): AppRoute {
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'create';
  const hash = window.location.hash.replace('#', '');
  if (hash === 'create' || hash === 'studio' || hash === 'plans' || hash === 'overview') {
    return hash;
  }
  return 'overview';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [plans, setPlans] = useState<EventPlanResult[]>(() => loadSavedPlans());
  const [activePlanId, setActivePlanId] = useState<string | null>(() => {
    const initial = loadSavedPlans();
    return initial[0]?.id ?? null;
  });
  const [studioTab, setStudioTab] = useState<StudioTab>('schedule');
  const [justCompletedPlanId, setJustCompletedPlanId] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    persistSavedPlans(plans);
  }, [plans]);

  useEffect(() => {
    document.title = ROUTE_TITLES[route];
  }, [route]);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    window.history.replaceState(null, '', `#${next}`);
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
    requestAnimationFrame(() => {
      mainRef.current?.focus({ preventScroll: true });
    });
  }, []);

  const handlePlanCreated = useCallback((newPlan: EventPlanResult) => {
    setPlans((prev) => [newPlan, ...prev]);
    setActivePlanId(newPlan.id);
    setJustCompletedPlanId(newPlan.id);
  }, []);

  const generator = useGenerateEvent(handlePlanCreated);

  const liveStatusMessage = useMemo(() => {
    if (generator.stage === 'idle') return '';
    if (generator.stage === 'completed') {
      return 'Audited event plan is ready to open in Plan Studio.';
    }
    if (generator.stage === 'error') {
      return generator.error ? `Agent run interrupted: ${generator.error}` : 'Agent run interrupted.';
    }
    const stageLabels: Record<string, string> = {
      mastermind: 'Mastermind is decomposing constraints.',
      'workhorse-draft': 'Workhorse is drafting schedule, budget, and checklist.',
      'devils-advocate': "Devil's Advocate is auditing the draft plan.",
      'workhorse-revision': 'Workhorse is applying audit fixes.',
      'final-verification': "Devil's Advocate is running final verification.",
    };
    return stageLabels[generator.stage] ?? '';
  }, [generator.stage, generator.error]);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) ?? plans[0] ?? null,
    [plans, activePlanId]
  );

  const updateActivePlan = useCallback(
    (updater: (plan: EventPlanResult) => EventPlanResult) => {
      if (!activePlan) return;
      setPlans((prev) => prev.map((p) => (p.id === activePlan.id ? updater(p) : p)));
    },
    [activePlan]
  );

  const handleScheduleChange = (nextSchedule: ScheduleItem[]) => {
    updateActivePlan((p) => ({ ...p, schedule: nextSchedule }));
  };

  const handleBudgetChange = (nextBudget: BudgetItem[]) => {
    updateActivePlan((p) => ({ ...p, budget: nextBudget }));
  };

  const handleChecklistChange = (nextChecklist: ChecklistItem[]) => {
    updateActivePlan((p) => ({ ...p, checklist: nextChecklist }));
  };

  const handleOpenPlan = (planId: string) => {
    setActivePlanId(planId);
    setStudioTab('schedule');
    navigate('studio');
  };

  const handleDeletePlan = (planId: string) => {
    setPlans((prev) => {
      const next = prev.filter((p) => p.id !== planId);
      if (activePlanId === planId) {
        setActivePlanId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const STUDIO_TABS: { id: StudioTab; label: string; count?: string }[] = activePlan
    ? [
        { id: 'schedule', label: 'Schedule', count: String(activePlan.schedule.length) },
        { id: 'budget', label: 'Budget Split', count: String(activePlan.budget.length) },
        {
          id: 'checklist',
          label: 'Checklist',
          count: `${activePlan.checklist.filter((c) => c.completed).length}/${activePlan.checklist.length}`,
        },
        {
          id: 'risks',
          label: 'Risk & Audit Report',
          count: String(activePlan.riskReport.findings.length),
        },
        { id: 'agents', label: 'Agent Handoffs' },
      ]
    : [];

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const total = STUDIO_TABS.length;
    if (total === 0) return;

    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % total;
    } else if (e.key === 'ArrowLeft') {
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

  const stageBannerKey = generator.error
    ? 'error'
    : generator.isRunning
      ? 'loading'
      : justCompletedPlanId && generator.stage === 'completed'
        ? 'results'
        : 'idle';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>

        <TopBar activeRoute={route} onNavigate={navigate} />

        <div className="sr-only" role="status" aria-live="polite">
          {liveStatusMessage}
        </div>

        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8"
        >
          {/* Route: Overview */}
          {route === 'overview' && (
            <OverviewView
              samplePlans={plans}
              onStartPlanning={() => {
                setJustCompletedPlanId(null);
                navigate('create');
              }}
              onInspectPlan={handleOpenPlan}
            />
          )}

          {/* Route: Create Event & Live Agent Stage */}
          {route === 'create' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] leading-[1.2] text-[var(--text-primary)]">
                    Create Event Plan
                  </h1>
                  <p className="text-sm text-[var(--text-muted)] mt-1.5 max-w-[62ch]">
                    Enter your event parameters to dispatch Mastermind, Workhorse, and Devil&apos;s
                    Advocate.
                  </p>
                </div>
                {activePlan && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenPlan(activePlan.id)}
                  >
                    <span>Open Latest Plan in Studio</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 rtl:-scale-x-100"
                      strokeWidth={2}
                      absoluteStrokeWidth
                      aria-hidden="true"
                    />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Event Brief Form */}
                <div className="lg:col-span-6">
                  <EventForm
                    isRunning={generator.isRunning}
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

                {/* Right Column: Live Agent Trio Collaboration Stage */}
                <div className="lg:col-span-6 space-y-5">
                  <AgentProgress stage={generator.stage} />

                  <AnimatePresence mode="wait">
                    {stageBannerKey === 'error' && generator.error && (
                      <motion.div
                        key="state-error"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={UI_TRANSITION}
                        role="alert"
                        className="bg-[var(--status-error-bg)] border border-[var(--status-error-border)] rounded-xl p-4 flex items-start gap-3"
                      >
                        <AlertTriangle
                          className="w-5 h-5 text-[var(--status-error)] shrink-0 mt-0.5"
                          strokeWidth={2}
                          absoluteStrokeWidth
                          aria-hidden="true"
                        />
                        <div className="space-y-1 text-sm min-w-0">
                          <div className="font-semibold text-red-950">Agent Run Interrupted</div>
                          <p className="text-xs text-[var(--status-error)] leading-relaxed break-words">
                            {generator.error}
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {stageBannerKey === 'loading' && (
                      <motion.div
                        key="state-loading"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={UI_TRANSITION}
                        className="bg-[var(--accent-subtle)] border border-[var(--accent-border)] rounded-xl p-4 flex items-center gap-3"
                      >
                        <Loader2
                          className="w-4 h-4 text-[var(--accent)] animate-spin shrink-0"
                          strokeWidth={2}
                          absoluteStrokeWidth
                          aria-hidden="true"
                        />
                        <div className="text-xs font-medium text-[var(--text-secondary)]">
                          {liveStatusMessage || 'Agents are collaborating on your event plan…'}
                        </div>
                      </motion.div>
                    )}

                    {stageBannerKey === 'results' && justCompletedPlanId && (
                      <motion.div
                        key="state-results"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={UI_TRANSITION}
                        className="bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex items-start gap-2.5">
                          <CheckCircle2
                            className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5"
                            strokeWidth={2}
                            absoluteStrokeWidth
                            aria-hidden="true"
                          />
                          <div>
                            <div className="text-sm font-bold text-emerald-950">
                              Audited event plan is ready
                            </div>
                            <p className="text-xs text-emerald-900 mt-0.5">
                              Devil&apos;s Advocate completed verification and saved the final plan.
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="neutral"
                          size="sm"
                          onClick={() => handleOpenPlan(justCompletedPlanId)}
                        >
                          <span>Open in Plan Studio</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 rtl:-scale-x-100"
                            strokeWidth={2}
                            absoluteStrokeWidth
                            aria-hidden="true"
                          />
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="grid grid-cols-1 gap-3.5">
                    <AgentCard
                      role="mastermind"
                      status={generator.agentStatuses.mastermind}
                      detail={
                        generator.mastermindPreview
                          ? generator.mastermindPreview.strategySummary
                          : undefined
                      }
                    />
                    <AgentCard
                      role="workhorse"
                      status={generator.agentStatuses.workhorse}
                      detail={
                        generator.revisionPreview
                          ? `Applied ${generator.revisionPreview.fixesApplied.length} revision fix(es) to lock in a clash-free schedule and verified budget.`
                          : undefined
                      }
                    />
                    <AgentCard
                      role="devils-advocate"
                      status={generator.agentStatuses['devils-advocate']}
                      detail={
                        generator.revisionPreview
                          ? generator.revisionPreview.critiqueSummary
                          : undefined
                      }
                    />
                  </div>

                  <AgentActivity entries={generator.activityLog} />
                </div>
              </div>
            </div>
          )}

          {/* Route: Plan Studio Dashboard */}
          {route === 'studio' && (
            <div className="space-y-6">
              {!activePlan ? (
                <EmptyState
                  title="No event plan selected"
                  description="Create a new event brief to generate an audited schedule, budget split, and checklist."
                  action={
                    <Button variant="primary" size="md" onClick={() => navigate('create')}>
                      Create Event Plan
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
                  />

                  {/* Workspace Tab Bar */}
                  <div
                    role="tablist"
                    aria-label="Event plan deliverables"
                    className="scroll-region filter-group rounded-xl"
                  >
                    {STUDIO_TABS.map((tab, idx) => {
                      const selected = studioTab === tab.id;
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
                          onClick={() => setStudioTab(tab.id)}
                          onKeyDown={(e) => handleTabKeyDown(e, idx)}
                          className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 transition-colors duration-150 ${
                            selected
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-control)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span>{tab.label}</span>
                          {tab.count && (
                            <span className="font-mono text-xs tabular-nums text-[var(--text-caption)]">
                              {tab.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Deliverable Panel */}
                  <div
                    id={`studio-panel-${studioTab}`}
                    role="tabpanel"
                    aria-labelledby={`studio-tab-${studioTab}`}
                  >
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
                        items={activePlan.checklist}
                        onChange={handleChecklistChange}
                      />
                    )}

                    {studioTab === 'risks' && <RiskReport plan={activePlan} />}

                    {studioTab === 'agents' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <section className="lg:col-span-6 panel-card rounded-xl p-6 space-y-5">
                          <div>
                            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                              Mastermind Task Decomposition
                            </h2>
                            <p className="text-xs text-[var(--text-muted)] mt-0.5">
                              Constraints and workstreams assigned to Workhorse.
                            </p>
                          </div>

                          <div className="space-y-2">
                            <h3 className="font-sans text-xs font-semibold text-[var(--text-primary)]">
                              Key Constraints
                            </h3>
                            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc pl-4">
                              {activePlan.mastermind.keyConstraints.map((c, idx) => (
                                <li key={idx} className="leading-relaxed">
                                  {c}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                            <h3 className="font-sans text-xs font-semibold text-[var(--text-primary)]">
                              Workstreams Assigned to Workhorse
                            </h3>
                            <ul className="divide-y divide-[var(--border-subtle)]">
                              {activePlan.mastermind.tasks.map((task) => (
                                <li key={task.id} className="py-3 first:pt-1 last:pb-0">
                                  <div className="flex items-center justify-between gap-2 min-w-0">
                                    <span className="text-sm font-semibold text-[var(--text-primary)] break-words">
                                      {task.title}
                                    </span>
                                    <span className="text-xs font-mono text-[var(--agent-mastermind)] capitalize shrink-0">
                                      {task.workstream}
                                    </span>
                                  </div>
                                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                                    {task.objective}
                                  </p>
                                  <p className="text-xs text-[var(--text-caption)] mt-1">
                                    Constraint: {task.targetConstraint}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </section>

                        <div className="lg:col-span-6">
                          <AgentActivity entries={activePlan.activityLog} />
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Route: Saved Plans */}
          {route === 'plans' && (
            <SavedPlansView
              plans={plans}
              activePlanId={activePlan?.id ?? null}
              onOpenPlan={handleOpenPlan}
              onDeletePlan={handleDeletePlan}
              onCreateNew={() => {
                setJustCompletedPlanId(null);
                navigate('create');
              }}
            />
          )}
        </main>

        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] mt-12">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-caption)]">
            <span>Agent Trio · Multi-Agent Event Planner</span>
            <span>Mastermind · Workhorse · Devil&apos;s Advocate</span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

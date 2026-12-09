import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
  Wallet,
  Workflow,
} from 'lucide-react';
import { lazy, Suspense, useMemo, useRef, type KeyboardEvent } from 'react';
import { calculateBudgetMetrics, formatDateLong, formatMoney, isPlanUnverified } from '../../lib/format';
import type { BudgetItem, ChecklistItem, EventPlanResult, ScheduleItem } from '../../types/event';
import { EventDetails } from '../event/EventDetails';
import { Button, EmptyState, StatusBadge } from '../ui/primitives';

const AgentTheatre = lazy(() =>
  import('../agents/AgentTheatre').then((m) => ({ default: m.AgentTheatre }))
);
const EventSchedule = lazy(() =>
  import('../plan/EventSchedule').then((m) => ({ default: m.EventSchedule }))
);
const BudgetBreakdown = lazy(() =>
  import('../plan/BudgetBreakdown').then((m) => ({ default: m.BudgetBreakdown }))
);
const EventChecklist = lazy(() =>
  import('../plan/EventChecklist').then((m) => ({ default: m.EventChecklist }))
);
const RiskReport = lazy(() =>
  import('../plan/RiskReport').then((m) => ({ default: m.RiskReport }))
);

export type StudioTab = 'overview' | 'agents' | 'schedule' | 'budget' | 'checklist' | 'risks';

interface StudioViewProps {
  activePlan: EventPlanResult | null;
  studioTab: StudioTab;
  sidebarCollapsed: boolean;
  onSelectTab: (tab: StudioTab) => void;
  onToggleSidebar: () => void;
  onCreateNew: () => void;
  onScheduleChange: (items: ScheduleItem[]) => void;
  onBudgetChange: (items: BudgetItem[]) => void;
  onChecklistChange: (items: ChecklistItem[]) => void;
  onToast: (message: string) => void;
}

export function StudioView({
  activePlan,
  studioTab,
  sidebarCollapsed,
  onSelectTab,
  onToggleSidebar,
  onCreateNew,
  onScheduleChange,
  onBudgetChange,
  onChecklistChange,
  onToast,
}: StudioViewProps) {
  const desktopTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mobileTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const completedChecklistCount = useMemo(
    () => (activePlan ? activePlan.checklist.filter((c) => c.completed).length : 0),
    [activePlan]
  );

  const budgetMetrics = useMemo(
    () =>
      activePlan
        ? calculateBudgetMetrics(activePlan.budget, activePlan.input.budget, activePlan.input.guests)
        : null,
    [activePlan]
  );

  const studioTabs: {
    id: StudioTab;
    label: string;
    count?: string;
    Icon: typeof LayoutDashboard;
  }[] = useMemo(
    () =>
      activePlan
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
              count: `${completedChecklistCount}/${activePlan.checklist.length}`,
              Icon: ClipboardCheck,
            },
            {
              id: 'risks',
              label: 'Audit Report',
              count: String(activePlan.riskReport.findings.length),
              Icon: ShieldAlert,
            },
          ]
        : [],
    [activePlan, completedChecklistCount]
  );

  const handleTabKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
    isMobile: boolean
  ) => {
    const total = studioTabs.length;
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
      const targetTab = studioTabs[nextIndex];
      onSelectTab(targetTab.id);
      const refs = isMobile ? mobileTabRefs.current : desktopTabRefs.current;
      refs[nextIndex]?.focus();
    }
  };

  if (!activePlan) {
    return (
      <EmptyState
        title="No event production selected"
        description="Create a new event brief to generate an audited schedule, budget split, and checklist."
        action={
          <Button variant="primary" size="md" onClick={onCreateNew}>
            Create Event Brief
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <EventDetails plan={activePlan} onCreateNew={onCreateNew} onExport={onToast} />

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
              onClick={onToggleSidebar}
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
            {studioTabs.map((tab, idx) => {
              const selected = studioTab === tab.id;
              const Icon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  id={`studio-tab-${tab.id}`}
                  ref={(el) => {
                    desktopTabRefs.current[idx] = el;
                  }}
                  role="tab"
                  type="button"
                  tabIndex={selected ? 0 : -1}
                  aria-selected={selected}
                  aria-controls={`studio-panel-${tab.id}`}
                  title={sidebarCollapsed ? tab.label : undefined}
                  onClick={() => onSelectTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx, false)}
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
          {studioTabs.map((tab, idx) => {
            const selected = studioTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`studio-mobile-tab-${tab.id}`}
                ref={(el) => {
                  mobileTabRefs.current[idx] = el;
                }}
                role="tab"
                type="button"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                aria-controls={`studio-panel-${tab.id}`}
                onClick={() => onSelectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx, true)}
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
                  <StatusBadge tone="neutral">{formatDateLong(activePlan.input.date)}</StatusBadge>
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

              <div className="panel-card rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onSelectTab('schedule')}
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
                  onClick={() => onSelectTab('budget')}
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
                  onClick={() => onSelectTab('checklist')}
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

          <Suspense
            fallback={
              <div className="panel-card rounded-2xl p-8 text-center text-xs text-[var(--text-muted)]">
                Loading section…
              </div>
            }
          >
            {studioTab === 'agents' && (
              <AgentTheatre
                stage="completed"
                agentStatuses={{
                  mastermind: 'completed',
                  workhorse: 'completed',
                  'devils-advocate': isPlanUnverified(activePlan.riskReport.verdict)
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
              <EventSchedule items={activePlan.schedule} onChange={onScheduleChange} />
            )}

            {studioTab === 'budget' && (
              <BudgetBreakdown
                items={activePlan.budget}
                totalBudget={activePlan.input.budget}
                currency={activePlan.input.currency}
                guests={activePlan.input.guests}
                onChange={onBudgetChange}
              />
            )}

            {studioTab === 'checklist' && (
              <EventChecklist
                planId={activePlan.id}
                items={activePlan.checklist}
                onChange={onChecklistChange}
              />
            )}

            {studioTab === 'risks' && <RiskReport plan={activePlan} />}
          </Suspense>
        </div>
      </div>
    </div>
  );
}

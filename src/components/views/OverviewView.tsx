import { ArrowRight, ArrowUpRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { formatDateLong, formatMoney } from '../../lib/format';
import { SECTION_TRANSITION, UI_TRANSITION } from '../../lib/motion';
import type { AgentRole, EventPlanResult } from '../../types/event';
import { AgentEmblem, Button, StatusBadge } from '../ui/primitives';

interface OverviewViewProps {
  userPlans: EventPlanResult[];
  demoPlans: EventPlanResult[];
  onStartPlanning: () => void;
  onExploreWorkflow: () => void;
  onInspectPlan: (planId: string) => void;
  onInspectDemo: (planId: string) => void;
}

const HERO_AGENTS: {
  role: AgentRole;
  step: string;
  name: string;
  title: string;
  color: string;
  bg: string;
  border: string;
  summary: string;
  outputs: string[];
}[] = [
  {
    role: 'mastermind',
    step: '01',
    name: 'Mastermind',
    title: 'Strategic Planner',
    color: 'text-[var(--agent-mastermind)]',
    bg: 'bg-[var(--agent-mastermind-bg)]',
    border: 'border-[var(--agent-mastermind-border)]',
    summary:
      'Breaks your event brief into workstreams, budget guardrails, and prioritized tasks for Workhorse.',
    outputs: ['Workstream Graph', 'Priority Matrix', 'Transition Constraints'],
  },
  {
    role: 'workhorse',
    step: '02',
    name: 'Workhorse',
    title: 'Execution Specialist',
    color: 'text-[#9B6B1E]',
    bg: 'bg-[var(--agent-workhorse-bg)]',
    border: 'border-[var(--agent-workhorse-border)]',
    summary:
      'Drafts minute-by-minute run of show blocks, category budget splits, and owner-assigned checklists.',
    outputs: ['Chronological Schedule', 'Budget Allocation', 'Ops Checklist'],
  },
  {
    role: 'devils-advocate',
    step: '03',
    name: "Devil's Advocate",
    title: 'Critical Reviewer',
    color: 'text-[var(--agent-advocate)]',
    bg: 'bg-[var(--agent-advocate-bg)]',
    border: 'border-[var(--agent-advocate-border)]',
    summary:
      'Runs deterministic math & overlap checks, hunts hidden risks, requests revisions, and audits Round 2 fixes.',
    outputs: ['Clash & Math Audit', 'Revision Loop Trigger', 'Final Verdict Stamp'],
  },
];

export function OverviewView({
  userPlans,
  demoPlans,
  onStartPlanning,
  onExploreWorkflow,
  onInspectPlan,
  onInspectDemo,
}: OverviewViewProps) {
  const [selectedRole, setSelectedRole] = useState<AgentRole>('devils-advocate');
  const activeAgent = HERO_AGENTS.find((a) => a.role === selectedRole) ?? HERO_AGENTS[2];

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Editorial Hero Composition */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SECTION_TRANSITION}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pt-2 sm:pt-4"
      >
        {/* Left Editorial Column */}
        <div className="lg:col-span-6 space-y-7 min-w-0">
          <div className="inline-flex items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--text-muted)]">
            <span className="w-5 h-px bg-[var(--accent)]" aria-hidden="true" />
            <span>Backstage OS · Multi-Agent Production</span>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-[2.75rem] sm:text-[3.75rem] xl:text-[4.35rem] leading-[1.01] tracking-[-0.02em] text-[var(--text-primary)]">
              Events don&apos;t <em className="italic text-[var(--accent)]">organise</em>{' '}
              themselves.
              <br />
              Your AI team <em className="italic">does.</em>
            </h1>
            <p className="text-base sm:text-[17px] text-[var(--text-secondary)] leading-[1.6] max-w-[54ch]">
              From the first idea to the final checklist, three specialised agents collaborate to
              build, challenge and verify your event plan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button variant="primary" size="lg" onClick={onStartPlanning}>
              <span>Create an Event</span>
              <ArrowRight className="w-4 h-4 rtl:-scale-x-100" strokeWidth={2} aria-hidden="true" />
            </Button>

            <Button variant="secondary" size="lg" onClick={onExploreWorkflow}>
              <span>Explore Agent Workflow</span>
            </Button>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-3 gap-4 max-w-lg text-xs">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Tagline
              </div>
              <div className="font-medium text-[var(--text-primary)] mt-1">
                One plan you can trust
              </div>
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Verification
              </div>
              <div className="font-medium text-[var(--text-primary)] mt-1">
                Round 1 + Round 2 Audit
              </div>
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Guardrails
              </div>
              <div className="font-medium text-[var(--text-primary)] mt-1">
                Deterministic Checks
              </div>
            </div>
          </div>
        </div>

        {/* Right Custom Collaborative Blueprint Canvas */}
        <div className="lg:col-span-6">
          <div className="panel-dossier rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] flex items-center justify-between gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-secondary)]">
                Collaborative Architecture
              </span>
              <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                Mastermind → Workhorse ↺ Devil&apos;s Advocate
              </span>
            </div>

            <div className="p-5 sm:p-6 studio-grid-bg space-y-5">
              {/* Interactive Connected Agent Graph */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 relative">
                {HERO_AGENTS.map((agent, idx) => {
                  const isSelected = selectedRole === agent.role;
                  return (
                    <button
                      key={agent.role}
                      type="button"
                      onClick={() => setSelectedRole(agent.role)}
                      aria-pressed={isSelected}
                      className={`text-left rounded-xl p-4 border transition-[border-color,box-shadow,transform] duration-150 cursor-pointer relative ${
                        isSelected
                          ? 'bg-[var(--bg-surface)] border-[var(--text-primary)] shadow-[var(--shadow-card)] -translate-y-0.5'
                          : 'bg-[var(--bg-surface)]/95 border-[var(--border-subtle)] hover:border-[var(--border-default)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`w-9 h-9 rounded-lg border flex items-center justify-center ${agent.bg} ${agent.border} ${agent.color}`}
                        >
                          <AgentEmblem role={agent.role} size={18} />
                        </span>
                        <span className="font-mono text-[11px] text-[var(--text-caption)] tabular-nums">
                          {agent.step}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        {agent.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {agent.title}
                      </div>
                      {idx < HERO_AGENTS.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="hidden sm:flex items-center justify-center w-5 h-5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)] text-[10px] font-mono absolute -right-4 top-1/2 -translate-y-1/2 z-10"
                        >
                          →
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Revision Return Loop Bar */}
              <div className="rounded-xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-default)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                  <RotateCcw
                    className="w-3.5 h-3.5 text-[var(--agent-advocate)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[var(--text-primary)]">
                      Verification Loop:
                    </strong>{' '}
                    Devil&apos;s Advocate returns errors to Workhorse, then runs a genuine Round 2
                    re-audit.
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--status-success)] shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Zero unverified approvals
                </span>
              </div>

              {/* Selected Node Detail Strip */}
              <motion.div
                key={activeAgent.role}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={UI_TRANSITION}
                className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-mono uppercase tracking-[0.08em] ${activeAgent.color}`}>
                      {activeAgent.step} · {activeAgent.name}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {activeAgent.title}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {activeAgent.summary}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeAgent.outputs.map((item) => (
                    <StatusBadge key={item} tone="neutral">
                      {item}
                    </StatusBadge>
                  ))}
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Capabilities Architectural Strip */}
      <section className="border-t border-[var(--border-subtle)] pt-12 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Studio Modules
            </div>
            <h2 className="font-display text-3xl sm:text-4xl text-[var(--text-primary)] leading-[1.1]">
              Built like an operations control room, not a prompt box.
            </h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onStartPlanning}>
            <span>Launch Brief Studio</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="panel-card rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
          {[
            {
              num: '01',
              title: 'Event Brief Studio',
              body: 'Split-screen production brief with live identity preview, calendar date validation, and budget guardrails.',
            },
            {
              num: '02',
              title: 'Cinematic Run of Show',
              body: 'Expandable phase timeline with automatic duration math and real-time overlap detection.',
            },
            {
              num: '03',
              title: 'Budget Intelligence',
              body: 'Segmented allocation rail, inline editing, per-guest ratios, and protected contingency reserve.',
            },
            {
              num: '04',
              title: 'Red Team Audit',
              body: 'Issue-by-issue findings, verified Round 1 → Round 2 revision diffs, and unambiguous verdict stamps.',
            },
          ].map((mod) => (
            <div key={mod.num} className="p-6 space-y-2.5">
              <div className="font-mono text-xs text-[var(--accent)] tabular-nums">{mod.num}</div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">{mod.title}</h3>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                {mod.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* User-Generated Productions (Only when real user plans exist) */}
      {userPlans.length > 0 && (
        <section className="border-t border-[var(--border-subtle)] pt-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--accent)] font-semibold">
                Your Productions (Saved in This Browser)
              </div>
              <h2 className="font-display text-3xl text-[var(--text-primary)]">
                Recent Generated Plans
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
              {userPlans.length} saved {userPlans.length === 1 ? 'plan' : 'plans'}
            </span>
          </div>

          <div className="panel-card rounded-2xl divide-y divide-[var(--border-subtle)] overflow-hidden">
            {userPlans.slice(0, 3).map((plan) => (
              <div
                key={plan.id}
                className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <StatusBadge tone="accent">Live AI Plan</StatusBadge>
                    {plan.editedSinceAudit && (
                      <StatusBadge tone="warning">Modified · Re-Audit Required</StatusBadge>
                    )}
                    <span className="font-medium text-[var(--text-secondary)]">
                      {plan.input.eventType}
                    </span>
                    <span aria-hidden="true" className="text-[var(--border-default)]">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                      {formatDateLong(plan.input.date)}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl text-[var(--text-primary)] break-words">
                    {plan.input.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] max-w-2xl line-clamp-1">
                    {plan.mastermind.strategySummary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-5 shrink-0">
                  <div className="text-left md:text-right">
                    <div className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatMoney(plan.input.budget, plan.input.currency)}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      {plan.input.guests} guests ·{' '}
                      {plan.editedSinceAudit ? 'Edited locally' : plan.riskReport.verdict}
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onInspectPlan(plan.id)}>
                    <span>Open Plan</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Isolated Sample Demonstration Briefs */}
      {demoPlans.length > 0 && (
        <section className="border-t border-[var(--border-subtle)] pt-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="warning">SAMPLE DATA — DEMONSTRATION ONLY</StatusBadge>
              </div>
              <h2 className="font-display text-3xl text-[var(--text-primary)]">
                Example Output Walkthroughs
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Static demonstration examples · Not stored in your saved plans
            </span>
          </div>

          <div className="panel-card rounded-2xl divide-y divide-[var(--border-subtle)] overflow-hidden">
            {demoPlans.map((plan) => (
              <div
                key={plan.id}
                className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <StatusBadge tone="neutral">Demo Example</StatusBadge>
                    <span className="font-medium text-[var(--text-secondary)]">
                      {plan.input.eventType}
                    </span>
                    <span aria-hidden="true" className="text-[var(--border-default)]">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                      {formatDateLong(plan.input.date)}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl text-[var(--text-primary)] break-words">
                    {plan.input.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] max-w-2xl line-clamp-1">
                    {plan.mastermind.strategySummary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-5 shrink-0">
                  <div className="text-left md:text-right">
                    <div className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatMoney(plan.input.budget, plan.input.currency)}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      {plan.input.guests} guests · {plan.riskReport.verdict}
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onInspectDemo(plan.id)}>
                    <span>Preview Demo</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

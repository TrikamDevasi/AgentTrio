import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  ShieldAlert,
} from 'lucide-react';
import { formatDateLong, formatMoney } from '../../lib/format';
import type { EventPlanResult } from '../../types/event';
import { Button } from '../ui/primitives';

interface OverviewViewProps {
  samplePlans: EventPlanResult[];
  onStartPlanning: () => void;
  onInspectPlan: (planId: string) => void;
}

export function OverviewView({ samplePlans, onStartPlanning, onInspectPlan }: OverviewViewProps) {
  return (
    <div className="space-y-12 sm:space-y-14">
      {/* Hero Section: Clear Product Pitch + Meaningful Revision Architecture Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pt-2 sm:pt-4">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6 min-w-0">
          <div className="space-y-4">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] tracking-[-0.025em] leading-[1.1]">
              Three specialized AI agents plan, audit, and fix your event before day one.
            </h1>
            <p className="text-base text-[var(--text-muted)] leading-[1.6] max-w-[62ch]">
              A single AI drafts quickly but misses overspending, clashing timings, and forgotten
              essentials. Enter your event type, date, budget, and guest count—then watch
              Mastermind, Workhorse, and Devil&apos;s Advocate build and stress-test a ready-to-run
              schedule, budget split, and operational checklist.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button variant="primary" size="md" onClick={onStartPlanning} className="px-5 py-2.5">
              <span>Create Event Plan</span>
              <ArrowRight
                className="w-4 h-4 rtl:-scale-x-100"
                strokeWidth={2}
                absoluteStrokeWidth
                aria-hidden="true"
              />
            </Button>

            {samplePlans[0] && (
              <Button
                variant="secondary"
                size="md"
                onClick={() => onInspectPlan(samplePlans[0].id)}
                className="px-5 py-2.5"
              >
                Inspect Audited Sample
              </Button>
            )}
          </div>
        </div>

        {/* Architectural Trio Workflow Panel */}
        <aside
          aria-label="Multi-agent revision loop overview"
          className="lg:col-span-5 panel-card rounded-xl p-5 sm:p-6 flex flex-col justify-between space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3.5 gap-3">
            <h2 className="font-sans text-sm font-bold text-[var(--text-primary)]">
              How the Revision Loop Works
            </h2>
            <span className="text-xs font-mono tabular-nums text-[var(--text-caption)] shrink-0">
              3 Agents · 5 Steps
            </span>
          </div>

          <ol className="space-y-4">
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[var(--agent-mastermind-bg)] border border-[var(--agent-mastermind-border)] flex items-center justify-center shrink-0 mt-0.5">
                <Compass
                  className="w-4 h-4 text-[var(--agent-mastermind)]"
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[var(--text-primary)]">01. Mastermind</div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                  Decomposes your event constraints into workstreams, budget ratios, and transition
                  rules.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[var(--agent-workhorse-bg)] border border-[var(--agent-workhorse-border)] flex items-center justify-center shrink-0 mt-0.5">
                <ClipboardList
                  className="w-4 h-4 text-[var(--agent-workhorse)]"
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[var(--text-primary)]">02. Workhorse</div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                  Drafts the chronological schedule, exact category budget split, and owner-assigned
                  checklist.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[var(--agent-advocate-bg)] border border-[var(--agent-advocate-border)] flex items-center justify-center shrink-0 mt-0.5">
                <ShieldAlert
                  className="w-4 h-4 text-[var(--agent-advocate)]"
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  03. Devil&apos;s Advocate
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                  Audits math, time overlaps, crowd bottlenecks, and forgotten essentials—sending
                  flaws back to Workhorse for a verified revision pass.
                </p>
              </div>
            </li>
          </ol>

          <div className="pt-3.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--status-success)]">
              <CheckCircle2
                className="w-3.5 h-3.5 shrink-0"
                strokeWidth={2}
                absoluteStrokeWidth
                aria-hidden="true"
              />
              Deterministic math &amp; clash validators
            </span>
            <span className="font-mono tabular-nums text-[var(--text-caption)] shrink-0">
              Zero overlaps
            </span>
          </div>
        </aside>
      </section>

      {/* Deliverables Breakdown: Unified Architectural Ledger Strip (no repeated identical cards) */}
      <section className="border-t border-[var(--border-subtle)] pt-10 space-y-6">
        <div className="max-w-[62ch]">
          <h2 className="font-display text-2xl font-bold tracking-[-0.015em] leading-[1.2] text-[var(--text-primary)]">
            Practical deliverables built for live execution
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
            Every plan opens in Plan Studio where you can adjust line items, add sessions, check off
            tasks, and export clean Markdown or CSV files.
          </p>
        </div>

        <div className="panel-card rounded-xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)]">
          <div className="p-5 sm:p-6 space-y-1.5">
            <h3 className="font-sans text-base font-bold text-[var(--text-primary)]">
              Clash-Free Schedule
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Minute-accurate run of show spanning setup, arrival, program, breaks, and
              wrap-up—with real-time overlap detection whenever you edit blocks.
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-1.5">
            <h3 className="font-sans text-base font-bold text-[var(--text-primary)]">
              Audited Budget Split
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Interactive category ledger enforcing your hard budget cap, per-guest cost ratios, and
              a protected 5%–10% contingency reserve.
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-1.5">
            <h3 className="font-sans text-base font-bold text-[var(--text-primary)]">
              Checklist &amp; Risk Playbook
            </h3>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Owner-assigned tasks from T-21 days through Day-of teardown, paired with Devil&apos;s
              Advocate audit diffs and contingency plans.
            </p>
          </div>
        </div>
      </section>

      {/* Ready-to-Inspect Audited Plans */}
      <section className="border-t border-[var(--border-subtle)] pt-10 space-y-5">
        <div className="max-w-[62ch]">
          <h2 className="font-display text-2xl font-bold tracking-[-0.015em] leading-[1.2] text-[var(--text-primary)]">
            Audited Reference Plans
          </h2>
          <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
            Open a complete multi-agent run to inspect the schedule, budget ledger, checklist, and
            revision history immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {samplePlans.slice(0, 2).map((plan) => {
            const fixedCount = plan.riskReport.findings.filter(
              (f) => f.status === 'Fixed in Revision'
            ).length;

            return (
              <article
                key={plan.id}
                className="panel-card rounded-xl p-5 flex flex-col justify-between space-y-4 transition-colors duration-150 hover:border-[var(--border-default)]"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-caption)]">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {plan.input.eventType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatDateLong(plan.input.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{plan.input.guests} guests</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(plan.input.budget, plan.input.currency)}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold tracking-[-0.01em] text-[var(--text-primary)] break-words">
                    {plan.input.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {plan.riskReport.executiveSummary}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[var(--text-muted)] tabular-nums">
                    {plan.schedule.length} sessions · {plan.checklist.length} tasks ·{' '}
                    <span className="font-semibold text-[var(--status-success)]">
                      {fixedCount} issues fixed
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onInspectPlan(plan.id)}
                  >
                    <span>Open in Studio</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 rtl:-scale-x-100"
                      strokeWidth={2}
                      absoluteStrokeWidth
                      aria-hidden="true"
                    />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

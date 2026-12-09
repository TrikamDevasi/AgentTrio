import { ArrowRight, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDateLong, formatMoney } from '../../lib/format';
import type { EventPlanResult } from '../../types/event';
import { Button, EmptyState, StatusBadge } from '../ui/primitives';

interface SavedPlansViewProps {
  plans: EventPlanResult[];
  activePlanId: string | null;
  onOpenPlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onCreateNew: () => void;
}

export function SavedPlansView({
  plans,
  activePlanId,
  onOpenPlan,
  onDeletePlan,
  onCreateNew,
}: SavedPlansViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return plans;
    return plans.filter(
      (p) =>
        p.input.title.toLowerCase().includes(q) ||
        p.input.eventType.toLowerCase().includes(q) ||
        p.input.venue.toLowerCase().includes(q)
    );
  }, [plans, query]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Archive &amp; Productions
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[var(--text-primary)] leading-tight">
            Saved Event Plans
          </h1>
          <p className="text-sm text-[var(--text-muted)] max-w-[62ch]">
            Reopen any live AI-generated or reference plan. All checklist updates and budget edits
            are saved automatically in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none sm:w-64 min-w-[180px]">
            <Search
              className="w-4 h-4 text-[var(--text-caption)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="plans-search" className="sr-only">
              Search saved plans
            </label>
            <input
              id="plans-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search productions…"
              className="input-field w-full pl-9 pr-3 py-2 text-base sm:text-sm rounded-xl"
            />
          </div>

          <Button variant="primary" size="md" onClick={onCreateNew}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New Plan</span>
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={plans.length === 0 ? 'No saved plans yet' : 'No matching plans'}
          description={
            plans.length === 0
              ? 'Create your first event brief to run Mastermind, Workhorse, and Devil’s Advocate.'
              : 'Try a different keyword, clear your search filter, or create a fresh event plan.'
          }
          action={
            <>
              {query.trim() && (
                <Button variant="secondary" size="md" onClick={() => setQuery('')}>
                  Clear Search
                </Button>
              )}
              <Button variant="primary" size="md" onClick={onCreateNew}>
                Create Event Plan
              </Button>
            </>
          }
        />
      ) : (
        <div className="panel-card rounded-2xl overflow-hidden">
          <ul className="divide-y divide-[var(--border-subtle)] md:hidden">
            {filtered.map((plan) => {
              const done = plan.checklist.filter((c) => c.completed).length;
              const isActive = plan.id === activePlanId;
              const isUnresolved =
                plan.riskReport.verdict === 'Unresolved Issues' ||
                plan.riskReport.verdict === 'Needs Revision';

              return (
                <li
                  key={plan.id}
                  className={`p-4 space-y-3 ${isActive ? 'bg-[var(--accent-subtle)]/40' : ''}`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={plan.source === 'ai-live' ? 'accent' : 'neutral'}>
                        {plan.source === 'ai-live' ? 'Live AI' : 'Sample'}
                      </StatusBadge>
                      <StatusBadge tone={isUnresolved ? 'error' : 'success'}>
                        {plan.riskReport.verdict}
                      </StatusBadge>
                    </div>
                    <div className="font-display text-xl text-[var(--text-primary)] break-words">
                      {plan.input.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">{plan.input.eventType}</div>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-[var(--text-caption)]">Date</dt>
                      <dd className="font-mono tabular-nums text-[var(--text-secondary)]">
                        {formatDateLong(plan.input.date)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-caption)]">Budget</dt>
                      <dd className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatMoney(plan.input.budget, plan.input.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-caption)]">Guests</dt>
                      <dd className="font-mono tabular-nums text-[var(--text-secondary)]">
                        {plan.input.guests}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-caption)]">Checklist</dt>
                      <dd className="font-mono tabular-nums text-[var(--text-secondary)]">
                        {done} / {plan.checklist.length}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <Button variant="secondary" size="sm" onClick={() => onOpenPlan(plan.id)}>
                      <span>Open Command Centre</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => onDeletePlan(plan.id)}
                      aria-label={`Delete plan ${plan.input.title}`}
                      className="p-2"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          <div
            tabIndex={0}
            role="region"
            aria-label="Saved event plans table"
            className="scroll-region hidden md:block overflow-x-auto"
          >
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="table-head">
                  <th className="py-3 px-5">Production</th>
                  <th className="py-3 px-5 w-36">Date</th>
                  <th className="py-3 px-5 w-24 text-right">Guests</th>
                  <th className="py-3 px-5 w-32 text-right">Budget</th>
                  <th className="py-3 px-5 w-28 text-right">Checklist</th>
                  <th className="py-3 px-5 w-44 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((plan) => {
                  const done = plan.checklist.filter((c) => c.completed).length;
                  const isActive = plan.id === activePlanId;
                  const isUnresolved =
                    plan.riskReport.verdict === 'Unresolved Issues' ||
                    plan.riskReport.verdict === 'Needs Revision';

                  return (
                    <tr
                      key={plan.id}
                      className={`table-row ${isActive ? 'bg-[var(--accent-subtle)]/35' : ''}`}
                    >
                      <td className="py-4 px-5">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <StatusBadge tone={plan.source === 'ai-live' ? 'accent' : 'neutral'}>
                            {plan.source === 'ai-live' ? 'Live AI' : 'Sample'}
                          </StatusBadge>
                          <StatusBadge tone={isUnresolved ? 'error' : 'success'}>
                            {plan.riskReport.verdict}
                          </StatusBadge>
                        </div>
                        <div className="font-semibold text-[var(--text-primary)] break-words">
                          {plan.input.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] mt-0.5">
                          {plan.input.eventType}
                          {plan.input.venue ? ` · ${plan.input.venue}` : ''}
                        </div>
                      </td>
                      <td className="py-4 px-5 font-mono text-xs tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                        {formatDateLong(plan.input.date)}
                      </td>
                      <td className="py-4 px-5 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                        {plan.input.guests}
                      </td>
                      <td className="py-4 px-5 text-right font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                        {formatMoney(plan.input.budget, plan.input.currency)}
                      </td>
                      <td className="py-4 px-5 text-right font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        {done} / {plan.checklist.length}
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button variant="secondary" size="sm" onClick={() => onOpenPlan(plan.id)}>
                            <span>Open</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => onDeletePlan(plan.id)}
                            aria-label={`Delete plan ${plan.input.title}`}
                            className="p-2"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

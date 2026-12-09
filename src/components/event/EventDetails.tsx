import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Plus } from 'lucide-react';
import { buildBudgetCsv, buildPlanMarkdown, triggerFileDownload } from '../../lib/api';
import {
  calculateBudgetMetrics,
  detectScheduleClashes,
  formatDateLong,
  formatMoney,
} from '../../lib/format';
import type { EventPlanResult } from '../../types/event';
import { Button } from '../ui/primitives';

interface EventDetailsProps {
  plan: EventPlanResult;
  onCreateNew: () => void;
}

export function EventDetails({ plan, onCreateNew }: EventDetailsProps) {
  const { input, schedule, budget, checklist, riskReport } = plan;
  const budgetMetrics = calculateBudgetMetrics(budget, input.budget, input.guests);
  const clashes = detectScheduleClashes(schedule);
  const completedCount = checklist.filter((c) => c.completed).length;
  const completionPct =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  const slug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const handleExportMarkdown = () => {
    triggerFileDownload(
      `${slug || 'event-plan'}.md`,
      buildPlanMarkdown(plan),
      'text/markdown;charset=utf-8'
    );
  };

  const handleExportCsv = () => {
    triggerFileDownload(
      `${slug || 'event-budget'}.csv`,
      buildBudgetCsv(plan),
      'text/csv;charset=utf-8'
    );
  };

  return (
    <section className="panel-card rounded-xl p-5 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-caption)]">
            <span className="font-semibold text-[var(--text-secondary)]">{input.eventType}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatDateLong(input.date)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {input.startTime}–{input.endTime}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{input.guests} guests</span>
            {input.venue && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-xs" title={input.venue}>
                  {input.venue}
                </span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-[-0.02em] leading-[1.2] break-words">
            {input.title}
          </h1>
          <p className="text-sm text-[var(--text-muted)] max-w-[65ch] leading-relaxed">
            {plan.mastermind.strategySummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={handleExportMarkdown}>
            <Download className="w-3.5 h-3.5" strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />
            <span>Export Plan (.md)</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <FileSpreadsheet className="w-3.5 h-3.5" strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />
            <span>Budget CSV</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={onCreateNew}>
            <Plus className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />
            <span>New Event</span>
          </Button>
        </div>
      </div>

      {/* 4-column high-density KPI strip */}
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-5">
        <div className="space-y-1">
          <dt className="text-xs font-medium text-[var(--text-caption)]">Budget Allocation</dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {formatMoney(budgetMetrics.totalAllocated, input.currency)}{' '}
            <span className="text-xs font-normal text-[var(--text-caption)]">
              / {formatMoney(input.budget, input.currency)}
            </span>
          </dd>
          <div className="flex items-center gap-1.5 text-xs">
            {budgetMetrics.isOverBudget ? (
              <>
                <AlertTriangle
                  className="w-3.5 h-3.5 text-[var(--status-error)] shrink-0"
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
                <span className="font-medium text-[var(--status-error)] tabular-nums">
                  Over by {formatMoney(budgetMetrics.overrunAmount, input.currency)}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2
                  className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0"
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
                <span className="text-[var(--text-muted)] tabular-nums">
                  {formatMoney(budgetMetrics.costPerGuest, input.currency)} / guest · Within cap
                </span>
              </>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <dt className="text-xs font-medium text-[var(--text-caption)]">Schedule Integrity</dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {schedule.length} blocks
          </dd>
          <div className="flex items-center gap-1.5 text-xs">
            {clashes.length > 0 ? (
              <>
                <AlertTriangle
                  className="w-3.5 h-3.5 text-[var(--status-error)] shrink-0"
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
                <span className="font-medium text-[var(--status-error)] tabular-nums">
                  {clashes.length} timing clash{clashes.length > 1 ? 'es' : ''}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2
                  className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0"
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
                <span className="text-[var(--text-muted)]">Zero timing overlaps</span>
              </>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <dt className="text-xs font-medium text-[var(--text-caption)]">Checklist Progress</dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {completedCount} / {checklist.length}{' '}
            <span className="text-xs font-normal text-[var(--text-caption)]">
              ({completionPct}%)
            </span>
          </dd>
          <div className="w-full h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden mt-1.5">
            <div
              className="h-full w-full bg-[var(--accent)] origin-left transition-transform duration-200 ease-[var(--ease-out)]"
              style={{ transform: `scaleX(${completionPct / 100})` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <dt className="text-xs font-medium text-[var(--text-caption)]">
            Devil&apos;s Advocate Audit
          </dt>
          <dd
            className={`text-sm font-semibold pt-0.5 ${
              riskReport.verdict === 'Unresolved Issues'
                ? 'text-[var(--status-error)]'
                : riskReport.verdict === 'Needs Revision'
                  ? 'text-[var(--status-warning)]'
                  : 'text-[var(--text-primary)]'
            }`}
          >
            {riskReport.verdict}
          </dd>
          <div className="text-xs text-[var(--text-muted)] tabular-nums">
            {
              riskReport.findings.filter(
                (f) => f.status === 'RESOLVED' || f.status === 'Fixed in Revision'
              ).length
            }{' '}
            resolved
            {riskReport.findings.some((f) => f.status === 'UNRESOLVED' || f.status === 'OPEN')
              ? ` · ${riskReport.findings.filter((f) => f.status === 'UNRESOLVED' || f.status === 'OPEN').length} unresolved`
              : ''}{' '}
            · {riskReport.revisionCount} revision
            {riskReport.revisionCount === 1 ? '' : 's'}
          </div>
        </div>
      </dl>
    </section>
  );
}

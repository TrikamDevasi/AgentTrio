import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { useMemo } from 'react';
import { buildBudgetCsv, buildPlanMarkdown, triggerFileDownload } from '../../lib/api';
import {
  calculateBudgetMetrics,
  detectScheduleClashes,
  formatDateLong,
  formatMoney,
  isPlanUnverified,
} from '../../lib/format';
import type { EventPlanResult } from '../../types/event';
import { Button, StatusBadge } from '../ui/primitives';

interface EventDetailsProps {
  plan: EventPlanResult;
  onCreateNew: () => void;
  onExport?: (message: string) => void;
}

export function EventDetails({ plan, onCreateNew, onExport }: EventDetailsProps) {
  const { input, schedule, budget, checklist, riskReport } = plan;
  const budgetMetrics = useMemo(
    () => calculateBudgetMetrics(budget, input.budget, input.guests),
    [budget, input.budget, input.guests]
  );
  const clashes = useMemo(() => detectScheduleClashes(schedule), [schedule]);
  const completedCount = useMemo(
    () => checklist.filter((c) => c.completed).length,
    [checklist]
  );
  const completionPct =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  const isUnresolved = riskReport.verdict === 'Unresolved Issues';
  const needsRevision = riskReport.verdict === 'Needs Revision';
  const isEdited = Boolean(plan.editedSinceAudit);
  const isApproved = !isPlanUnverified(riskReport.verdict) && !isEdited;

  const slug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const handleExportMarkdown = () => {
    const filename = `${slug || 'event-plan'}.md`;
    triggerFileDownload(filename, buildPlanMarkdown(plan), 'text/markdown;charset=utf-8');
    onExport?.(`Exported ${filename}`);
  };

  const handleExportCsv = () => {
    const filename = `${slug || 'event-budget'}.csv`;
    triggerFileDownload(filename, buildBudgetCsv(plan), 'text/csv;charset=utf-8');
    onExport?.(`Exported ${filename}`);
  };

  return (
    <section className="panel-dossier rounded-2xl p-5 sm:p-7 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <StatusBadge tone={plan.source === 'ai-live' ? 'accent' : 'warning'}>
              {plan.source === 'ai-live'
                ? 'Live AI Production'
                : 'SAMPLE DATA — DEMONSTRATION ONLY'}
            </StatusBadge>
            <span className="font-mono uppercase tracking-[0.08em] text-[11px] font-semibold text-[var(--text-secondary)]">
              {input.eventType}
            </span>
            <span aria-hidden="true" className="text-[var(--border-default)]">
              ·
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {formatDateLong(input.date)}
            </span>
            <span aria-hidden="true" className="text-[var(--border-default)]">
              ·
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {input.startTime}–{input.endTime}
            </span>
            <span aria-hidden="true" className="text-[var(--border-default)]">
              ·
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
              {input.guests.toLocaleString('en-US')} guests
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.06] text-[var(--text-primary)] tracking-[-0.015em] break-words">
            {input.title}
          </h1>

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            {isEdited ? (
              <span className="inline-flex items-center gap-1.5 text-[#9B6B1E]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Plan edited locally — previous AI audit approval invalidated. Re-audit required.
              </span>
            ) : isApproved ? (
              <span className="inline-flex items-center gap-1.5 text-[var(--status-success)]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Your production plan is verified and ready for execution.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[var(--status-error)]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Attention required: unresolved audit defects or validation issues remain.
              </span>
            )}
            {input.venue && (
              <>
                <span aria-hidden="true" className="text-[var(--border-default)]">
                  ·
                </span>
                <span className="text-[var(--text-muted)] truncate max-w-sm">{input.venue}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={handleExportMarkdown}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Plan (.md)</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Budget CSV</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onCreateNew}>
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Event</span>
          </Button>
        </div>
      </div>

      {/* 5-Metric Operational Command Strip */}
      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5 space-y-1">
          <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Total Budget
          </dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {formatMoney(input.budget, input.currency)}
          </dd>
          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            {formatMoney(budgetMetrics.costPerGuest, input.currency)} / guest
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5 space-y-1">
          <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Allocated
          </dt>
          <dd
            className={`font-mono text-lg font-semibold tabular-nums ${
              budgetMetrics.isOverBudget ? 'text-[var(--status-error)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {formatMoney(budgetMetrics.totalAllocated, input.currency)}
          </dd>
          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            {budgetMetrics.utilizationPct.toFixed(1)}% utilized
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5 space-y-1">
          <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            {budgetMetrics.isOverBudget ? 'Overrun' : 'Remaining'}
          </dt>
          <dd
            className={`font-mono text-lg font-semibold tabular-nums ${
              budgetMetrics.isOverBudget
                ? 'text-[var(--status-error)]'
                : 'text-[var(--status-success)]'
            }`}
          >
            {formatMoney(
              budgetMetrics.isOverBudget ? budgetMetrics.overrunAmount : budgetMetrics.remaining,
              input.currency
            )}
          </dd>
          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
            {clashes.length > 0 ? (
              <span className="text-[var(--status-error)] font-medium">
                {clashes.length} timing clash{clashes.length > 1 ? 'es' : ''}
              </span>
            ) : (
              <span>{schedule.length} clash-free blocks</span>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
          <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Tasks Completed
          </dt>
          <dd className="font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {completedCount} / {checklist.length}
          </dd>
          <div className="w-full h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
            <div
              className="h-full w-full bg-[var(--status-success)] origin-left transition-transform duration-200"
              style={{ transform: `scaleX(${completionPct / 100})` }}
            />
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5 space-y-1">
          <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Audit Status
          </dt>
          <dd
            className={`text-sm font-semibold flex items-center gap-1.5 pt-0.5 ${
              isEdited
                ? 'text-[#9B6B1E]'
                : isUnresolved
                  ? 'text-[var(--status-error)]'
                  : needsRevision
                    ? 'text-[var(--status-warning)]'
                    : 'text-[var(--status-success)]'
            }`}
          >
            {isEdited ? (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : isUnresolved ? (
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : needsRevision ? (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {isEdited ? 'Re-Audit Required' : riskReport.verdict}
            </span>
          </dd>
          <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
            {riskReport.revisionCount} revision{riskReport.revisionCount === 1 ? '' : 's'} ·{' '}
            {riskReport.findings.length} findings
          </div>
        </div>
      </dl>
    </section>
  );
}

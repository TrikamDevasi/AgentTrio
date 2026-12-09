import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { formatMoney } from '../../lib/format';
import type { EventPlanResult } from '../../types/event';
import { StatusBadge } from '../ui/primitives';

interface RiskReportProps {
  plan: EventPlanResult;
}

function AuditStamp({ approved, label }: { approved: boolean; label: string }) {
  return (
    <div
      className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border font-mono text-xs uppercase tracking-[0.1em] font-semibold ${
        approved
          ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
          : 'border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error)]'
      }`}
    >
      {approved ? (
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
      ) : (
        <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </div>
  );
}

export function RiskReport({ plan }: RiskReportProps) {
  const { riskReport, input, validation } = plan;
  const [expandedFindingId, setExpandedFindingId] = useState<string | null>(
    riskReport.findings[0]?.id ?? null
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'unresolved' | 'resolved' | 'advisory'>('all');

  const isUnresolved = riskReport.verdict === 'Unresolved Issues';
  const needsRevision = riskReport.verdict === 'Needs Revision';
  const isEdited = Boolean(plan.editedSinceAudit);
  const isApproved = !isUnresolved && !needsRevision && !isEdited;

  const resolvedCount = riskReport.findings.filter(
    (f) => f.status === 'RESOLVED' || f.status === 'Fixed in Revision'
  ).length;
  const unresolvedCount = riskReport.findings.filter(
    (f) => f.status === 'UNRESOLVED' || f.status === 'OPEN'
  ).length;
  const criticalCount = riskReport.findings.filter((f) => f.severity === 'Critical').length;

  const filteredFindings = riskReport.findings.filter((f) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'resolved') return f.status === 'RESOLVED' || f.status === 'Fixed in Revision';
    if (statusFilter === 'unresolved') return f.status === 'UNRESOLVED' || f.status === 'OPEN';
    return f.status === 'ADVISORY' || f.status === 'Monitoring Required';
  });

  const validatorErrors = validation
    ? [...validation.budgetIssues, ...validation.scheduleIssues, ...validation.checklistIssues]
    : [];

  return (
    <div className="space-y-6">
      {/* Executive Red Team Inspection Dossier */}
      <section className="panel-dossier rounded-2xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--agent-advocate)] font-semibold">
              Devil&apos;s Advocate Red Team Report
            </div>
            <h2 className="font-display text-3xl text-[var(--text-primary)]">
              Verification &amp; Risk Audit
            </h2>
          </div>

          <AuditStamp
            approved={isApproved}
            label={isEdited ? 'Modified — Re-Audit Required' : riskReport.verdict}
          />
        </div>

        {isEdited && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-3 text-xs font-medium text-[#9B6B1E] leading-relaxed"
          >
            This plan was manually edited after Devil&apos;s Advocate completed its audit. The
            previous approval is invalidated and deterministic checks below reflect your latest
            edits. Re-run the brief if you want a fresh AI audit.
          </div>
        )}

        {(isUnresolved || needsRevision) && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] px-4 py-3 text-xs font-medium text-[var(--status-error)] leading-relaxed"
          >
            {isUnresolved
              ? 'Verification failed: unresolved Critical/Warning findings or deterministic validator errors remain after the bounded revision pass. Inspect each item below before executing this plan.'
              : 'Revision required: outstanding audit defects must be resolved before verification.'}
          </div>
        )}

        <p className="text-sm text-[var(--text-secondary)] max-w-[70ch] leading-relaxed">
          {riskReport.executiveSummary}
        </p>

        {/* 5 Audit Telemetry Metrics */}
        <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3">
            <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Total Issues
            </dt>
            <dd className="font-mono text-xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
              {riskReport.findings.length}
            </dd>
          </div>
          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3">
            <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Critical
            </dt>
            <dd className="font-mono text-xl font-semibold tabular-nums text-[var(--status-error)] mt-1">
              {criticalCount}
            </dd>
          </div>
          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3">
            <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Revisions
            </dt>
            <dd className="font-mono text-xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
              {riskReport.revisionCount}
            </dd>
          </div>
          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3">
            <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Resolved
            </dt>
            <dd className="font-mono text-xl font-semibold tabular-nums text-[var(--status-success)] mt-1">
              {resolvedCount}
            </dd>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3">
            <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Unresolved
            </dt>
            <dd
              className={`font-mono text-xl font-semibold tabular-nums mt-1 ${
                unresolvedCount > 0 ? 'text-[var(--status-error)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {unresolvedCount}
            </dd>
          </div>
        </dl>

        {validatorErrors.length > 0 && (
          <div className="rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] p-4 space-y-2 text-xs">
            <div className="font-mono uppercase tracking-[0.08em] font-semibold text-[var(--status-error)]">
              Deterministic Validator Failures ({validatorErrors.length})
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[var(--text-primary)]">
              {validatorErrors.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* AI Revision History: Round 1 vs Round 2 Comparison */}
      {riskReport.revisionHistory.length > 0 && (
        <section className="panel-card rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
              AI Revision History
            </div>
            <h3 className="font-display text-2xl text-[var(--text-primary)] mt-0.5">
              Before &amp; After Verification Diff
            </h3>
          </div>

          <div className="space-y-4">
            {riskReport.revisionHistory.map((rev) => {
              const budgetDelta = rev.revisedTotalBudget - rev.draftTotalBudget;
              const overCap = rev.revisedTotalBudget > input.budget;
              return (
                <div
                  key={rev.round}
                  className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-stretch"
                >
                  {/* Round 1 Snapshot */}
                  <div className="lg:col-span-5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-muted)] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-[var(--agent-advocate)]">
                        Round {rev.round} Audit
                      </span>
                      <StatusBadge tone="warning">
                        {rev.issuesFlagged} issue{rev.issuesFlagged === 1 ? '' : 's'}
                      </StatusBadge>
                    </div>

                    <dl className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="text-[var(--text-muted)]">Draft Allocation</dt>
                        <dd className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                          {formatMoney(rev.draftTotalBudget, input.currency)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Schedule Clashes</dt>
                        <dd className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                          {rev.draftScheduleIssues}
                        </dd>
                      </div>
                    </dl>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-2.5">
                      {rev.critiqueSummary}
                    </p>
                  </div>

                  {/* Connector */}
                  <div className="hidden lg:flex lg:col-span-1 items-center justify-center" aria-hidden="true">
                    <span className="w-8 h-8 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)]">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>

                  {/* Round 2 Snapshot */}
                  <div
                    className={`lg:col-span-5 rounded-xl border p-4 space-y-3 ${
                      overCap || rev.revisedScheduleIssues > 0
                        ? 'border-[var(--status-error-border)] bg-[var(--status-error-bg)]'
                        : 'border-[var(--status-success-border)] bg-[var(--status-success-bg)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-[var(--text-primary)]">
                        Round 2 Verification
                      </span>
                      <StatusBadge tone={overCap || rev.revisedScheduleIssues > 0 ? 'error' : 'success'}>
                        {rev.fixesApplied.length} fix{rev.fixesApplied.length === 1 ? '' : 'es'} submitted
                      </StatusBadge>
                    </div>

                    <dl className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="text-[var(--text-muted)]">Revised Allocation</dt>
                        <dd
                          className={`font-mono text-base font-semibold tabular-nums mt-0.5 ${
                            overCap ? 'text-[var(--status-error)]' : 'text-[var(--status-success)]'
                          }`}
                        >
                          {formatMoney(rev.revisedTotalBudget, input.currency)}{' '}
                          <span className="text-[11px] font-normal">
                            ({budgetDelta >= 0 ? '+' : ''}
                            {formatMoney(budgetDelta, input.currency)})
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Schedule Clashes</dt>
                        <dd className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)] mt-0.5">
                          {rev.revisedScheduleIssues}
                        </dd>
                      </div>
                    </dl>

                    {rev.round2CritiqueSummary ? (
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-2.5">
                        {rev.round2CritiqueSummary}
                      </p>
                    ) : rev.fixesApplied.length > 0 ? (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-2.5">
                        {rev.fixesApplied.map((fix, i) => (
                          <li key={i}>{fix}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Expandable Audit Findings */}
      <section className="panel-card rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl text-[var(--text-primary)]">
              Audit Findings &amp; Resolution Ledger
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Expand any finding to inspect severity, explanation, recommendation, and actual verification status.
            </p>
          </div>

          <div role="group" aria-label="Filter audit findings by status" className="filter-group">
            {(['all', 'unresolved', 'resolved', 'advisory'] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={statusFilter === f}
                onClick={() => setStatusFilter(f)}
                className="filter-tab capitalize"
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {filteredFindings.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-[var(--text-muted)]">
            {riskReport.findings.length === 0
              ? 'No audit findings returned.'
              : 'No findings match this filter category.'}
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {filteredFindings.map((finding) => {
              const expanded = expandedFindingId === finding.id;
              const isResolved =
                finding.status === 'RESOLVED' || finding.status === 'Fixed in Revision';
              const isOpen = finding.status === 'UNRESOLVED' || finding.status === 'OPEN';

              const SeverityIcon =
                finding.severity === 'Critical'
                  ? ShieldAlert
                  : finding.severity === 'Warning'
                    ? AlertTriangle
                    : Info;

              return (
                <li key={finding.id} className="p-4 sm:p-5">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedFindingId(expanded ? null : finding.id)}
                    className="w-full text-left flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <StatusBadge
                          tone={
                            finding.severity === 'Critical'
                              ? 'error'
                              : finding.severity === 'Warning'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          <SeverityIcon className="w-3 h-3" aria-hidden="true" />
                          <span>{finding.severity}</span>
                        </StatusBadge>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {finding.area}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-semibold text-[var(--text-primary)] break-words">
                        {finding.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 pt-0.5">
                      <StatusBadge tone={isResolved ? 'success' : isOpen ? 'error' : 'warning'}>
                        {finding.status}
                      </StatusBadge>
                      <ChevronDown
                        className={`w-4 h-4 text-[var(--text-muted)] transition-transform duration-150 ${
                          expanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {expanded && (
                    <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-2.5 text-xs">
                      <p className="text-[var(--text-secondary)] leading-relaxed max-w-[75ch]">
                        {finding.detail}
                      </p>

                      <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5 space-y-1.5">
                        {finding.fixApplied && (
                          <div>
                            <span className="font-semibold text-[var(--status-success)]">
                              Fix Applied:{' '}
                            </span>
                            <span className="text-[var(--text-primary)]">{finding.fixApplied}</span>
                          </div>
                        )}
                        {finding.resolutionNote && (
                          <div>
                            <span className="font-semibold text-[var(--text-primary)]">
                              Round 2 Verification:{' '}
                            </span>
                            <span className="text-[var(--text-secondary)]">
                              {finding.resolutionNote}
                            </span>
                          </div>
                        )}
                        <div>
                          <span className="font-semibold text-[var(--text-primary)]">
                            Recommended Action:{' '}
                          </span>
                          <span className="text-[var(--text-secondary)]">
                            {finding.recommendedFix}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Residual Day-Of Risks */}
      <section className="panel-card rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[var(--border-subtle)]">
          <h3 className="font-display text-2xl text-[var(--text-primary)]">
            Day-Of Contingency Playbook
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Residual operational risks to monitor during live execution.
          </p>
        </div>

        <ul className="divide-y divide-[var(--border-subtle)] md:hidden">
          {riskReport.residualRisks.map((item) => (
            <li key={item.id} className="p-4 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge
                  tone={
                    item.severity === 'High'
                      ? 'error'
                      : item.severity === 'Medium'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {item.severity} Risk
                </StatusBadge>
                <span className="font-medium text-[var(--text-secondary)]">{item.owner}</span>
              </div>
              <div className="font-semibold text-sm text-[var(--text-primary)]">{item.risk}</div>
              <p className="text-[var(--text-muted)] leading-relaxed">{item.mitigation}</p>
            </li>
          ))}
        </ul>

        <div
          tabIndex={0}
          role="region"
          aria-label="Residual day-of operational risks table"
          className="scroll-region hidden md:block overflow-x-auto"
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="table-head">
                <th className="py-3 px-5 w-28">Severity</th>
                <th className="py-3 px-5 w-1/3">Operational Risk</th>
                <th className="py-3 px-5">Mitigation Playbook</th>
                <th className="py-3 px-5 w-40">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {riskReport.residualRisks.map((item) => (
                <tr key={item.id} className="table-row">
                  <td className="py-3.5 px-5 align-top">
                    <StatusBadge
                      tone={
                        item.severity === 'High'
                          ? 'error'
                          : item.severity === 'Medium'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {item.severity}
                    </StatusBadge>
                  </td>
                  <td className="py-3.5 px-5 align-top font-medium text-[var(--text-primary)]">
                    {item.risk}
                  </td>
                  <td className="py-3.5 px-5 align-top text-xs text-[var(--text-secondary)] leading-relaxed">
                    {item.mitigation}
                  </td>
                  <td className="py-3.5 px-5 align-top text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
                    {item.owner}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

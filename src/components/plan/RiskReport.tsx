import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { formatMoney } from '../../lib/format';
import type { EventPlanResult } from '../../types/event';

interface RiskReportProps {
  plan: EventPlanResult;
}

export function RiskReport({ plan }: RiskReportProps) {
  const { riskReport, input, validation } = plan;
  const isUnresolved = riskReport.verdict === 'Unresolved Issues';
  const needsRevision = riskReport.verdict === 'Needs Revision';
  const hasAdvisories = riskReport.verdict === 'Approved with Advisories';

  const verdictStyle = isUnresolved
    ? {
        Icon: ShieldAlert,
        textClass: 'text-[var(--status-error)]',
        bannerClass:
          'border-[var(--status-error)] bg-[rgba(185,28,28,0.06)] text-[var(--status-error)]',
        notice:
          'Verification failed: unresolved Critical/Warning findings or deterministic validator errors remain after the bounded revision pass. Review the flagged items below before executing this plan.',
      }
    : needsRevision
      ? {
          Icon: AlertTriangle,
          textClass: 'text-[var(--status-warning)]',
          bannerClass:
            'border-[var(--status-warning)] bg-[rgba(180,83,9,0.06)] text-[var(--status-warning)]',
          notice: 'This draft requires revision before it is ready for live execution.',
        }
      : hasAdvisories
        ? {
            Icon: Info,
            textClass: 'text-[var(--status-warning)]',
            bannerClass: '',
            notice: '',
          }
        : {
            Icon: CheckCircle2,
            textClass: 'text-[var(--status-success)]',
            bannerClass: '',
            notice: '',
          };

  const VerdictIcon = verdictStyle.Icon;

  return (
    <div className="space-y-6">
      {/* Executive Audit Verdict */}
      <section className="panel-card rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              Devil&apos;s Advocate Audit Report
            </h2>
            <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${verdictStyle.textClass}`}>
              <VerdictIcon
                className="w-3.5 h-3.5 shrink-0"
                strokeWidth={2}
                absoluteStrokeWidth
                aria-hidden="true"
              />
              <span>{riskReport.verdict}</span>
            </div>
          </div>
          <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            {riskReport.findings.length} audit findings · {riskReport.revisionCount} revision cycle
            {riskReport.revisionCount === 1 ? '' : 's'}
          </div>
        </div>

        {verdictStyle.notice && (
          <div
            role="alert"
            className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium leading-relaxed ${verdictStyle.bannerClass}`}
          >
            {verdictStyle.notice}
          </div>
        )}

        <p className="text-sm text-[var(--text-secondary)] max-w-[65ch] leading-relaxed">
          {riskReport.executiveSummary}
        </p>

        {validation &&
          (!validation.budgetValid || !validation.scheduleValid || !validation.checklistValid) && (
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5 space-y-1.5 text-xs">
              <div className="font-semibold text-[var(--status-error)]">
                Remaining Deterministic Validator Checks
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                {[...validation.budgetIssues, ...validation.scheduleIssues, ...validation.checklistIssues].map(
                  (issue, i) => (
                    <li key={i}>{issue}</li>
                  )
                )}
              </ul>
            </div>
          )}

        {/* Revision Comparison */}
        {riskReport.revisionHistory.length > 0 && (
          <div className="pt-2 space-y-3">
            <h3 className="font-sans text-xs font-semibold text-[var(--text-primary)]">
              Before &amp; After Revision Impact
            </h3>

            {/* Mobile stacked revision cards (<640px) */}
            <ul className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-lg sm:hidden">
              {riskReport.revisionHistory.map((rev) => (
                <li key={rev.round} className="p-3.5 space-y-2 text-xs">
                  <div className="font-semibold text-[var(--text-primary)]">
                    Round {rev.round} Audit &rarr; Workhorse Revision
                  </div>
                  <dl className="grid grid-cols-2 gap-2">
                    <div>
                      <dt className="text-[var(--text-caption)]">Draft Allocation</dt>
                      <dd className="font-mono tabular-nums text-[var(--text-muted)]">
                        {formatMoney(rev.draftTotalBudget, input.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-caption)]">Revised Allocation</dt>
                      <dd
                        className={`font-mono tabular-nums font-semibold ${
                          rev.revisedTotalBudget > input.budget
                            ? 'text-[var(--status-error)]'
                            : 'text-[var(--status-success)]'
                        }`}
                      >
                        {formatMoney(rev.revisedTotalBudget, input.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-caption)]">Schedule Issues</dt>
                      <dd className="font-mono tabular-nums text-[var(--text-secondary)]">
                        {rev.draftScheduleIssues} &rarr; {rev.revisedScheduleIssues}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-caption)]">Fixes Applied</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                        {rev.fixesApplied.length}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            {/* Desktop comparison table (>=640px) */}
            <div
              tabIndex={0}
              role="region"
              aria-label="Before and after revision comparison table"
              className="scroll-region hidden sm:block overflow-x-auto border border-[var(--border-subtle)] rounded-lg"
            >
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="table-head">
                    <th className="py-2.5 px-3.5">Revision Round</th>
                    <th className="py-2.5 px-3.5 text-right">Draft Allocation</th>
                    <th className="py-2.5 px-3.5 text-right">Revised Allocation</th>
                    <th className="py-2.5 px-3.5 text-right">Schedule Issues</th>
                    <th className="py-2.5 px-3.5 text-right">Fixes Applied</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {riskReport.revisionHistory.map((rev) => (
                    <tr key={rev.round}>
                      <td className="py-2.5 px-3.5 font-medium text-[var(--text-primary)]">
                        Round {rev.round} Audit &rarr; Workhorse Revision
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-[var(--text-muted)]">
                        {formatMoney(rev.draftTotalBudget, input.currency)}
                      </td>
                      <td
                        className={`py-2.5 px-3.5 text-right font-mono tabular-nums font-semibold ${
                          rev.revisedTotalBudget > input.budget
                            ? 'text-[var(--status-error)]'
                            : 'text-[var(--status-success)]'
                        }`}
                      >
                        {formatMoney(rev.revisedTotalBudget, input.currency)}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {rev.draftScheduleIssues} &rarr; {rev.revisedScheduleIssues}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                        {rev.fixesApplied.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Caught Findings & Fixes */}
      <section className="panel-card rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)]">
          <h3 className="font-sans text-base font-bold text-[var(--text-primary)]">
            Mistakes Caught &amp; Sent Back to Workhorse
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Each issue flagged by Devil&apos;s Advocate alongside the verified fix applied in
            revision.
          </p>
        </div>

        <ul className="divide-y divide-[var(--border-subtle)]">
          {riskReport.findings.map((finding) => {
            const SeverityIcon =
              finding.severity === 'Critical'
                ? ShieldAlert
                : finding.severity === 'Warning'
                  ? AlertTriangle
                  : Info;

            const severityColor =
              finding.severity === 'Critical'
                ? 'text-[var(--status-error)]'
                : finding.severity === 'Warning'
                  ? 'text-[var(--status-warning)]'
                  : 'text-[var(--text-muted)]';

            return (
              <li key={finding.id} className="p-4 sm:p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <SeverityIcon
                      className={`w-4 h-4 shrink-0 ${severityColor}`}
                      strokeWidth={2}
                      absoluteStrokeWidth
                      aria-hidden="true"
                    />
                    <span className={`font-semibold ${severityColor}`}>{finding.severity}</span>
                    <span aria-hidden="true" className="text-[var(--border-default)]">
                      ·
                    </span>
                    <span className="font-medium text-[var(--text-secondary)]">{finding.area}</span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    {finding.status === 'RESOLVED' || finding.status === 'Fixed in Revision' ? (
                      <>
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[var(--status-success)]"
                          strokeWidth={2}
                          absoluteStrokeWidth
                          aria-hidden="true"
                        />
                        <span className="text-[var(--status-success)]">
                          {finding.status === 'RESOLVED' ? 'Resolved (Round 2 Verified)' : 'Fixed in Revision'}
                        </span>
                      </>
                    ) : finding.status === 'UNRESOLVED' || finding.status === 'OPEN' ? (
                      <>
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-[var(--status-error)]"
                          strokeWidth={2}
                          absoluteStrokeWidth
                          aria-hidden="true"
                        />
                        <span className="text-[var(--status-error)]">
                          {finding.status === 'UNRESOLVED' ? 'Unresolved' : 'Open'}
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-[var(--status-warning)]"
                          strokeWidth={2}
                          absoluteStrokeWidth
                          aria-hidden="true"
                        />
                        <span className="text-[var(--status-warning)]">
                          {finding.status === 'ADVISORY' ? 'Advisory' : 'Monitoring Required'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <h4 className="text-sm font-bold text-[var(--text-primary)]">{finding.title}</h4>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-[75ch]">
                  {finding.detail}
                </p>

                <div className="text-xs text-[var(--text-secondary)] bg-[var(--bg-subtle)] rounded-lg px-3.5 py-2.5 border border-[var(--border-subtle)] space-y-1">
                  {finding.fixApplied ? (
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">
                        Workhorse Fix Applied:{' '}
                      </span>
                      <span>{finding.fixApplied}</span>
                    </div>
                  ) : finding.resolutionNote ? (
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">
                        Round 2 Verification:{' '}
                      </span>
                      <span>{finding.resolutionNote}</span>
                    </div>
                  ) : null}
                  <div>
                    <span className="font-semibold text-[var(--text-primary)]">
                      Recommended Action:{' '}
                    </span>
                    <span>{finding.recommendedFix}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Residual Day-Of Risks */}
      <section className="panel-card rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)]">
          <h3 className="font-sans text-base font-bold text-[var(--text-primary)]">
            Day-Of Contingency &amp; Residual Risk Playbook
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            External operational risks to keep on your radar during live execution.
          </p>
        </div>

        {/* Mobile stacked risks (<768px) */}
        <ul className="divide-y divide-[var(--border-subtle)] md:hidden">
          {riskReport.residualRisks.map((item) => (
            <li key={item.id} className="p-4 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-semibold ${
                    item.severity === 'High'
                      ? 'text-[var(--status-error)]'
                      : item.severity === 'Medium'
                        ? 'text-[var(--status-warning)]'
                        : 'text-[var(--text-muted)]'
                  }`}
                >
                  {item.severity} Risk
                </span>
                <span className="font-medium text-[var(--text-secondary)]">{item.owner}</span>
              </div>
              <div className="font-semibold text-sm text-[var(--text-primary)]">{item.risk}</div>
              <p className="text-[var(--text-muted)] leading-relaxed">{item.mitigation}</p>
            </li>
          ))}
        </ul>

        {/* Desktop residual risk table (>=768px) */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Residual day-of operational risks table"
          className="scroll-region hidden md:block overflow-x-auto"
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="table-head">
                <th className="py-3 px-4 w-24">Severity</th>
                <th className="py-3 px-4 w-1/3">Operational Risk</th>
                <th className="py-3 px-4">Mitigation Playbook</th>
                <th className="py-3 px-4 w-36">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {riskReport.residualRisks.map((item) => (
                <tr key={item.id} className="table-row">
                  <td className="py-3.5 px-4 align-top text-xs font-semibold whitespace-nowrap">
                    <span
                      className={
                        item.severity === 'High'
                          ? 'text-[var(--status-error)]'
                          : item.severity === 'Medium'
                            ? 'text-[var(--status-warning)]'
                            : 'text-[var(--text-muted)]'
                      }
                    >
                      {item.severity}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 align-top font-medium text-[var(--text-primary)] text-sm">
                    {item.risk}
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs text-[var(--text-muted)] leading-relaxed">
                    {item.mitigation}
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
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

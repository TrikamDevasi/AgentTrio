import { ArrowRight, CheckCircle2, RotateCcw, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { formatMoney } from '../../lib/format';
import { UI_TRANSITION } from '../../lib/motion';
import type {
  AgentActivityEntry,
  AgentRole,
  AgentStatus,
  CurrencyCode,
  MastermindPlan,
  PipelineStage,
  RevisionRecord,
  RiskFinding,
  AuditVerdict,
} from '../../types/event';
import { StatusBadge } from '../ui/primitives';
import { AgentActivity } from './AgentActivity';
import { AgentCard } from './AgentCard';
import { AgentProgress } from './AgentProgress';

interface AgentTheatreProps {
  stage: PipelineStage;
  agentStatuses: Record<AgentRole, AgentStatus>;
  mastermind?: MastermindPlan | null;
  revision?: RevisionRecord | null;
  findings?: RiskFinding[];
  verdict?: AuditVerdict;
  currency?: CurrencyCode;
  scheduleCount?: number;
  budgetCount?: number;
  checklistCount?: number;
  activityLog: AgentActivityEntry[];
  emptyActivityMessage?: string;
}

export function AgentTheatre({
  stage,
  agentStatuses,
  mastermind,
  revision,
  findings,
  verdict,
  currency = 'USD',
  scheduleCount,
  budgetCount,
  checklistCount,
  activityLog,
  emptyActivityMessage,
}: AgentTheatreProps) {
  const isRevising = stage === 'workhorse-revision' || stage === 'final-verification' || Boolean(revision);
  const resolvedCount = findings
    ? findings.filter((f) => f.status === 'RESOLVED' || f.status === 'Fixed in Revision').length
    : revision?.resolvedCount;
  const unresolvedCount = findings
    ? findings.filter((f) => f.status === 'UNRESOLVED' || f.status === 'OPEN').length
    : revision?.unresolvedCount;

  const isUnverified = verdict === 'Unresolved Issues' || verdict === 'Needs Revision';

  return (
    <div className="space-y-5">
      <AgentProgress stage={stage} />

      {/* Connected 3-Agent Orchestration Graph */}
      <section className="panel-dossier rounded-2xl p-5 sm:p-6 space-y-5 studio-grid-bg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-secondary)] font-semibold">
              Agent Collaboration Theatre
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Directional execution graph: Mastermind → Workhorse → Devil&apos;s Advocate (live backend state)
            </p>
          </div>
          {verdict && (
            <StatusBadge tone={isUnverified ? 'error' : 'success'}>
              {isUnverified ? (
                <ShieldAlert className="w-3 h-3" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{verdict}</span>
            </StatusBadge>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-stretch">
          {/* Node 1: Mastermind */}
          <div className="lg:col-span-3 flex flex-col">
            <AgentCard
              role="mastermind"
              status={agentStatuses.mastermind}
              detail={mastermind?.strategySummary}
              expandedContent={
                mastermind ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      {mastermind.tasks.length} Assigned Tasks
                    </div>
                    <ul className="space-y-1.5">
                      {mastermind.tasks.slice(0, 5).map((task) => (
                        <li
                          key={task.id}
                          className="rounded-lg bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-2.5 space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)] truncate">
                              {task.title}
                            </span>
                            {task.priority && (
                              <span className="font-mono text-[10px] text-[var(--agent-mastermind)] shrink-0">
                                {task.priority}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                            {task.objective}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : undefined
              }
            />
          </div>

          {/* Connector 1 -> 2 */}
          <div className="hidden lg:flex lg:col-span-1 items-center justify-center" aria-hidden="true">
            <div className="flex flex-col items-center gap-1">
              <span
                className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                  agentStatuses.mastermind === 'completed'
                    ? 'bg-[var(--agent-mastermind-bg)] border-[var(--agent-mastermind-border)] text-[var(--agent-mastermind)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-caption)]'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
              <span className="font-mono text-[10px] text-[var(--text-caption)]">Assigns</span>
            </div>
          </div>

          {/* Node 2: Workhorse */}
          <div className="lg:col-span-3 flex flex-col">
            <AgentCard
              role="workhorse"
              status={agentStatuses.workhorse}
              detail={
                revision && revision.fixesApplied.length > 0
                  ? `Applied ${revision.fixesApplied.length} audit revision fix(es) to schedule, budget, and checklist.`
                  : scheduleCount !== undefined
                    ? `Built ${scheduleCount} schedule blocks, ${budgetCount} budget lines, and ${checklistCount} checklist items.`
                    : undefined
              }
              expandedContent={
                revision && revision.fixesApplied.length > 0 ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      Fixes Submitted in Revision
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                      {revision.fixesApplied.map((fix, idx) => (
                        <li key={idx} className="leading-snug">
                          {fix}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : undefined
              }
            />
          </div>

          {/* Connector 2 -> 3 */}
          <div className="hidden lg:flex lg:col-span-1 items-center justify-center" aria-hidden="true">
            <div className="flex flex-col items-center gap-1">
              <span
                className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                  agentStatuses.workhorse === 'completed' || agentStatuses.workhorse === 'revising'
                    ? 'bg-[var(--agent-workhorse-bg)] border-[var(--agent-workhorse-border)] text-[#9B6B1E]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-caption)]'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
              <span className="font-mono text-[10px] text-[var(--text-caption)]">Audits</span>
            </div>
          </div>

          {/* Node 3: Devil's Advocate */}
          <div className="lg:col-span-3 flex flex-col">
            <AgentCard
              role="devils-advocate"
              status={agentStatuses['devils-advocate']}
              detail={revision?.round2CritiqueSummary || revision?.critiqueSummary}
              expandedContent={
                findings && findings.length > 0 ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                      <span>{findings.length} total findings</span>
                      <span>
                        {resolvedCount ?? 0} resolved · {unresolvedCount ?? 0} open
                      </span>
                    </div>
                    <ul className="space-y-1">
                      {findings.slice(0, 4).map((f) => (
                        <li
                          key={f.id}
                          className="rounded-lg bg-[var(--bg-muted)] border border-[var(--border-subtle)] px-2.5 py-2 flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {f.title}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                            {f.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : undefined
              }
            />
          </div>
        </div>

        {/* Revision Feedback Loop Connector Callout (only shown when real revision state exists) */}
        {isRevising && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={UI_TRANSITION}
            className="rounded-xl bg-[var(--bg-surface)] border border-dashed border-[var(--agent-advocate)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[var(--agent-advocate-bg)] border border-[var(--agent-advocate-border)] text-[var(--agent-advocate)] flex items-center justify-center shrink-0 mt-0.5">
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--agent-advocate)]">
                    Revision {String(revision?.round ?? 1).padStart(2, '0')} · Devil&apos;s Advocate ↺ Workhorse
                  </span>
                  {revision && (
                    <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      {revision.issuesFlagged} issue{revision.issuesFlagged === 1 ? '' : 's'} sent back
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed break-words">
                  {revision?.critiqueSummary ||
                    "Workhorse is revising the draft against Devil's Advocate feedback before Round 2 verification."}
                </p>
              </div>
            </div>

            {revision && (
              <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-[var(--border-subtle)]">
                <div>
                  <div className="text-[10px] text-[var(--text-caption)] uppercase">Draft</div>
                  <div className="text-[var(--text-muted)]">
                    {formatMoney(revision.draftTotalBudget, currency)}
                  </div>
                </div>
                <span aria-hidden="true" className="text-[var(--text-caption)]">
                  →
                </span>
                <div>
                  <div className="text-[10px] text-[var(--text-caption)] uppercase">Revised</div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    {formatMoney(revision.revisedTotalBudget, currency)}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </section>

      <AgentActivity entries={activityLog} emptyMessage={emptyActivityMessage} />
    </div>
  );
}

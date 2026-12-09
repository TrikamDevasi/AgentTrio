import { CheckCircle2, Circle, Loader2, XCircle } from 'lucide-react';
import type { PipelineStage } from '../../types/event';

interface AgentProgressProps {
  stage: PipelineStage;
}

const STEPS: { id: PipelineStage; label: string; stepNum: string }[] = [
  { id: 'mastermind', label: 'Mastermind', stepNum: '01' },
  { id: 'workhorse-draft', label: 'Draft Plan', stepNum: '02' },
  { id: 'devils-advocate', label: 'Round 1 Audit', stepNum: '03' },
  { id: 'workhorse-revision', label: 'Revision', stepNum: '04' },
  { id: 'final-verification', label: 'Round 2 Sign-Off', stepNum: '05' },
];

const ORDER: Record<PipelineStage, number> = {
  idle: -1,
  mastermind: 0,
  'workhorse-draft': 1,
  'devils-advocate': 2,
  'workhorse-revision': 3,
  'final-verification': 4,
  completed: 5,
  error: -2,
};

export function AgentProgress({ stage }: AgentProgressProps) {
  const currentIndex = ORDER[stage];

  return (
    <div className="panel-card rounded-2xl p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-4">
        <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-secondary)] font-semibold">
          Execution Sequence
        </div>
        <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
          {stage === 'idle' && 'Awaiting Brief'}
          {stage === 'completed' && '5 / 5 Verified'}
          {stage === 'error' && 'Interrupted'}
          {currentIndex >= 0 && currentIndex < 5 && `Stage ${currentIndex + 1} / 5`}
        </span>
      </div>

      <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {STEPS.map((step, idx) => {
          const isCompleted = currentIndex > idx || stage === 'completed';
          const isCurrent = currentIndex === idx;
          const isError = stage === 'error' && idx === 0;

          return (
            <li
              key={step.id}
              aria-current={isCurrent ? 'step' : undefined}
              className={`px-3 py-2.5 rounded-xl border text-xs transition-colors duration-150 ${
                isCurrent
                  ? 'border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                  : isCompleted
                    ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--text-primary)]'
                    : isError
                      ? 'border-[var(--status-error-border)] bg-[var(--status-error-bg)] text-[var(--status-error)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-muted)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="font-mono text-[11px] tabular-nums opacity-80">
                  {step.stepNum}
                </span>
                {isCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0" aria-hidden="true" />
                ) : isCurrent ? (
                  <Loader2 className="w-3.5 h-3.5 text-[var(--accent)] animate-spin shrink-0" aria-hidden="true" />
                ) : isError ? (
                  <XCircle className="w-3.5 h-3.5 text-[var(--status-error)] shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-[var(--border-default)] shrink-0" aria-hidden="true" />
                )}
              </div>
              <div className="font-semibold leading-snug truncate">{step.label}</div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

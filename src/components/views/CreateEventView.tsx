import { AlertTriangle, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { lazy, Suspense, useState } from 'react';
import { UI_TRANSITION } from '../../lib/motion';
import type {
  AgentActivityEntry,
  AgentRole,
  AgentStatus,
  CurrencyCode,
  EventInput,
  EventPlanResult,
  MastermindPlan,
  PipelineStage,
  RevisionRecord,
} from '../../types/event';
import { EventBriefPreview, type LiveBriefDraft } from '../event/EventBriefPreview';
import { EventForm } from '../event/EventForm';
import { Button } from '../ui/primitives';

const AgentTheatre = lazy(() =>
  import('../agents/AgentTheatre').then((m) => ({ default: m.AgentTheatre }))
);

const DEFAULT_DRAFT: LiveBriefDraft = {
  title: '',
  eventType: 'College Fest',
  date: '',
  startTime: '09:00',
  endTime: '17:30',
  budget: '',
  currency: 'USD',
  guests: '',
  venue: '',
  notes: '',
};

export interface CreateEventViewProps {
  activePlan: EventPlanResult | null;
  justCompletedPlanId: string | null;
  liveStatusMessage: string;
  generator: {
    stage: PipelineStage;
    agentStatuses: Record<AgentRole, AgentStatus>;
    activityLog: AgentActivityEntry[];
    mastermindPreview: MastermindPlan | null;
    revisionPreview: RevisionRecord | null;
    error: string | null;
    isRunning: boolean;
    generate: (input: EventInput) => void;
    reset: () => void;
  };
  onSubmitBrief: (input: EventInput) => void;
  onResetStream: () => void;
  onOpenPlan: (planId: string) => void;
  onCurrencyChange?: (currency: CurrencyCode) => void;
}

export function CreateEventView({
  activePlan,
  justCompletedPlanId,
  liveStatusMessage,
  generator,
  onSubmitBrief,
  onResetStream,
  onOpenPlan,
  onCurrencyChange,
}: CreateEventViewProps) {
  const [liveDraft, setLiveDraft] = useState<LiveBriefDraft>(DEFAULT_DRAFT);

  const stageBannerKey = generator.error
    ? 'error'
    : generator.isRunning
      ? 'loading'
      : justCompletedPlanId && generator.stage === 'completed'
        ? 'results'
        : 'idle';

  const handleDraftChange = (next: LiveBriefDraft) => {
    setLiveDraft(next);
    if (next.currency !== liveDraft.currency) {
      onCurrencyChange?.(next.currency);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Production Intake
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[var(--text-primary)] leading-tight">
            Configure Brief &amp; Dispatch Team
          </h1>
        </div>
        {activePlan && (
          <Button variant="secondary" size="sm" onClick={() => onOpenPlan(activePlan.id)}>
            <span>Open Latest in Command Centre</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <EventForm
            isRunning={generator.isRunning}
            onDraftChange={handleDraftChange}
            onSubmit={onSubmitBrief}
            onResetStream={onResetStream}
          />
        </div>

        <div className="lg:col-span-5 space-y-5">
          <EventBriefPreview draft={liveDraft} stage={generator.stage} />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {stageBannerKey === 'error' && generator.error && (
          <motion.div
            key="state-error"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={UI_TRANSITION}
            role="alert"
            className="bg-[var(--status-error-bg)] border border-[var(--status-error-border)] rounded-2xl p-4 sm:p-5 flex items-start gap-3"
          >
            <AlertTriangle
              className="w-5 h-5 text-[var(--status-error)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1 text-sm min-w-0">
              <div className="font-semibold text-[var(--status-error)]">Agent Run Interrupted</div>
              <p className="text-xs text-[var(--text-primary)] leading-relaxed break-words">
                {generator.error}
              </p>
            </div>
          </motion.div>
        )}

        {stageBannerKey === 'loading' && (
          <motion.div
            key="state-loading"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={UI_TRANSITION}
            className="bg-[var(--bg-surface)] border border-[var(--accent-border)] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[var(--shadow-card)]"
          >
            <div className="flex items-center gap-3">
              <Loader2
                className="w-4 h-4 text-[var(--accent)] animate-spin shrink-0"
                aria-hidden="true"
              />
              <div className="text-xs sm:text-sm font-medium text-[var(--text-primary)]">
                {liveStatusMessage || 'Agents are collaborating on your event plan…'}
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={generator.reset}>
              Cancel Run
            </Button>
          </motion.div>
        )}

        {stageBannerKey === 'results' && justCompletedPlanId && (
          <motion.div
            key="state-results"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={UI_TRANSITION}
            className="bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="min-w-0 flex items-start gap-3">
              <CheckCircle2
                className="w-5 h-5 text-[var(--status-success)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Multi-agent event plan completed
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Open the Command Centre to review Run of Show, Budget Canvas, Checklist, and Audit
                  Report.
                </p>
              </div>
            </div>
            <Button
              variant="neutral"
              size="sm"
              onClick={() => onOpenPlan(justCompletedPlanId)}
            >
              <span>Open Command Centre</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {(generator.isRunning ||
        generator.activityLog.length > 0 ||
        generator.stage !== 'idle') && (
        <Suspense
          fallback={
            <div className="panel-card rounded-2xl p-6 text-xs text-[var(--text-muted)]">
              Loading Agent Theatre…
            </div>
          }
        >
          <AgentTheatre
            stage={generator.stage}
            agentStatuses={generator.agentStatuses}
            mastermind={generator.mastermindPreview}
            revision={generator.revisionPreview}
            currency={liveDraft.currency}
            activityLog={generator.activityLog}
          />
        </Suspense>
      )}
    </div>
  );
}

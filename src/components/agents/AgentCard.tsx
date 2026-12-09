import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Compass,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import type { AgentRole, AgentStatus } from '../../types/event';

interface AgentCardProps {
  role: AgentRole;
  status: AgentStatus;
  detail?: string;
}

const AGENT_META: Record<
  AgentRole,
  {
    name: string;
    subtitle: string;
    responsibility: string;
    Icon: typeof Compass;
    iconBoxClass: string;
    iconClass: string;
    activeBorderClass: string;
  }
> = {
  mastermind: {
    name: 'Mastermind',
    subtitle: 'Task Architect',
    responsibility:
      'Breaks the event brief into concrete workstreams, budget ratios, and hard constraints.',
    Icon: Compass,
    iconBoxClass: 'bg-[var(--agent-mastermind-bg)] border-[var(--agent-mastermind-border)]',
    iconClass: 'text-[var(--agent-mastermind)]',
    activeBorderClass: 'border-[var(--agent-mastermind)]',
  },
  workhorse: {
    name: 'Workhorse',
    subtitle: 'Execution Planner',
    responsibility:
      'Builds the clash-free schedule, exact budget split, and operational checklist—then applies audit fixes.',
    Icon: ClipboardList,
    iconBoxClass: 'bg-[var(--agent-workhorse-bg)] border-[var(--agent-workhorse-border)]',
    iconClass: 'text-[var(--agent-workhorse)]',
    activeBorderClass: 'border-[var(--agent-workhorse)]',
  },
  'devils-advocate': {
    name: "Devil's Advocate",
    subtitle: 'Risk & Quality Auditor',
    responsibility:
      'Hunts for overspending, clashing timings, bottlenecks, and forgotten items—sending work back to be fixed.',
    Icon: ShieldAlert,
    iconBoxClass: 'bg-[var(--agent-advocate-bg)] border-[var(--agent-advocate-border)]',
    iconClass: 'text-[var(--agent-advocate)]',
    activeBorderClass: 'border-[var(--agent-advocate)]',
  },
};

const STATUS_DISPLAY: Record<AgentStatus, { label: string; textClass: string }> = {
  idle: {
    label: 'Standby',
    textClass: 'text-[var(--text-caption)]',
  },
  working: {
    label: 'Working',
    textClass: 'text-[var(--accent)]',
  },
  reviewing: {
    label: 'Auditing',
    textClass: 'text-[var(--agent-advocate)]',
  },
  revising: {
    label: 'Revising',
    textClass: 'text-[var(--agent-workhorse)]',
  },
  completed: {
    label: 'Verified',
    textClass: 'text-[var(--status-success)]',
  },
  error: {
    label: 'Blocked',
    textClass: 'text-[var(--status-error)]',
  },
};

export function AgentCard({ role, status, detail }: AgentCardProps) {
  const meta = AGENT_META[role];
  const state = STATUS_DISPLAY[status];
  const Icon = meta.Icon;

  const isBusy = status === 'working' || status === 'reviewing' || status === 'revising';
  const borderClass = isBusy
    ? meta.activeBorderClass
    : status === 'error'
      ? 'border-[var(--status-error-border)]'
      : 'border-[var(--border-subtle)]';

  return (
    <article
      className={`bg-[var(--bg-surface)] border rounded-xl p-4 shadow-[var(--shadow-card)] transition-colors duration-150 ${borderClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${meta.iconBoxClass}`}
          >
            <Icon
              className={`w-4 h-4 ${meta.iconClass}`}
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <h3 className="font-sans text-sm font-bold text-[var(--text-primary)] truncate">
              {meta.name}
            </h3>
            <p className="text-xs text-[var(--text-caption)] truncate">{meta.subtitle}</p>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 ${state.textClass}`}
        >
          {isBusy && (
            <Loader2
              className="w-3.5 h-3.5 animate-spin"
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden="true"
            />
          )}
          {status === 'completed' && (
            <CheckCircle2
              className="w-3.5 h-3.5"
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden="true"
            />
          )}
          {status === 'error' && (
            <AlertTriangle
              className="w-3.5 h-3.5"
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden="true"
            />
          )}
          <span>{state.label}</span>
        </div>
      </div>

      <p className="text-xs text-[var(--text-muted)] mt-3 leading-relaxed break-words">
        {detail || meta.responsibility}
      </p>
    </article>
  );
}

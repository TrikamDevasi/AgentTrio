import { AlertTriangle, CheckCircle2, ChevronDown, Loader2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { AgentRole, AgentStatus } from '../../types/event';
import { AgentEmblem } from '../ui/primitives';

interface AgentCardProps {
  role: AgentRole;
  status: AgentStatus;
  detail?: string;
  expandedContent?: ReactNode;
}

const AGENT_META: Record<
  AgentRole,
  {
    step: string;
    name: string;
    subtitle: string;
    responsibility: string;
    accentText: string;
    iconBox: string;
    activeBorder: string;
    dotColor: string;
  }
> = {
  mastermind: {
    step: '01',
    name: 'Mastermind',
    subtitle: 'Strategic Planner',
    responsibility:
      'Breaks event constraints into prioritized workstreams, budget guidelines, and transition targets.',
    accentText: 'text-[var(--agent-mastermind)]',
    iconBox: 'bg-[var(--agent-mastermind-bg)] border-[var(--agent-mastermind-border)] text-[var(--agent-mastermind)]',
    activeBorder: 'border-[var(--agent-mastermind)]',
    dotColor: 'bg-[var(--agent-mastermind)]',
  },
  workhorse: {
    step: '02',
    name: 'Workhorse',
    subtitle: 'Execution Engine',
    responsibility:
      'Builds the chronological schedule, category budget split, and owner checklist—then applies audit revisions.',
    accentText: 'text-[#9B6B1E]',
    iconBox: 'bg-[var(--agent-workhorse-bg)] border-[var(--agent-workhorse-border)] text-[#9B6B1E]',
    activeBorder: 'border-[var(--agent-workhorse)]',
    dotColor: 'bg-[var(--agent-workhorse)]',
  },
  'devils-advocate': {
    step: '03',
    name: "Devil's Advocate",
    subtitle: 'Quality Inspection',
    responsibility:
      'Audits budgets, schedule overlaps, missing tasks, and risks—returning flaws and verifying Round 2 fixes.',
    accentText: 'text-[var(--agent-advocate)]',
    iconBox: 'bg-[var(--agent-advocate-bg)] border-[var(--agent-advocate-border)] text-[var(--agent-advocate)]',
    activeBorder: 'border-[var(--agent-advocate)]',
    dotColor: 'bg-[var(--agent-advocate)]',
  },
};

const STATUS_DISPLAY: Record<AgentStatus, { label: string; textClass: string }> = {
  idle: { label: 'Standby', textClass: 'text-[var(--text-caption)]' },
  working: { label: 'Working', textClass: 'text-[var(--accent)]' },
  reviewing: { label: 'Auditing', textClass: 'text-[var(--agent-advocate)]' },
  revising: { label: 'Revising', textClass: 'text-[#9B6B1E]' },
  completed: { label: 'Verified', textClass: 'text-[var(--status-success)]' },
  error: { label: 'Blocked', textClass: 'text-[var(--status-error)]' },
};

export function AgentCard({ role, status, detail, expandedContent }: AgentCardProps) {
  const [expanded, setExpanded] = useState(false);
  const meta = AGENT_META[role];
  const state = STATUS_DISPLAY[status];
  const isActive = status === 'working' || status === 'reviewing' || status === 'revising';

  return (
    <article
      className={`panel-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-colors duration-150 ${
        isActive ? meta.activeBorder : ''
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBox}`}>
              <AgentEmblem role={role} size={19} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`font-mono text-[11px] tabular-nums ${meta.accentText}`}>
                  {meta.step}
                </span>
                <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {meta.name}
                </h3>
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">{meta.subtitle}</div>
            </div>
          </div>

          <div className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 pt-0.5 ${state.textClass}`}>
            {isActive && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />}
            {status === 'completed' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            {status === 'error' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span>{state.label}</span>
          </div>
        </div>

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {detail || meta.responsibility}
        </p>
      </div>

      {expandedContent && (
        <div className="pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer py-1"
          >
            <span>{expanded ? 'Hide agent details' : 'Inspect agent output'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {expanded && <div className="pt-2.5 space-y-2">{expandedContent}</div>}
        </div>
      )}
    </article>
  );
}

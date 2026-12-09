import { AlertTriangle, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import type { AgentActivityEntry, AgentRole } from '../../types/event';

interface AgentActivityProps {
  entries: AgentActivityEntry[];
  emptyMessage?: string;
}

const AGENT_NAMES: Record<AgentRole, string> = {
  mastermind: 'Mastermind',
  workhorse: 'Workhorse',
  'devils-advocate': "Devil's Advocate",
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return '--:--:--';
  }
}

export function AgentActivity({ entries, emptyMessage }: AgentActivityProps) {
  return (
    <section className="panel-card rounded-xl p-5">
      <div className="flex items-center justify-between gap-4 pb-3.5 border-b border-[var(--border-subtle)]">
        <h3 className="font-sans text-sm font-bold text-[var(--text-primary)]">
          Agent Handoff Log
        </h3>
        <span className="text-xs font-mono tabular-nums text-[var(--text-caption)]">
          {entries.length} {entries.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] py-8 text-center mx-auto max-w-md">
          {emptyMessage ||
            "Submit an event brief to watch Mastermind, Workhorse, and Devil's Advocate collaborate in real time."}
        </p>
      ) : (
        <ol className="divide-y divide-[var(--border-subtle)] mt-1">
          {entries.map((entry) => {
            const OutcomeIcon =
              entry.outcome === 'flagged'
                ? AlertTriangle
                : entry.outcome === 'resolved'
                  ? CheckCircle2
                  : entry.outcome === 'handoff'
                    ? ArrowRight
                    : Info;

            const iconColor =
              entry.outcome === 'flagged'
                ? 'text-[var(--status-warning)]'
                : entry.outcome === 'resolved'
                  ? 'text-[var(--status-success)]'
                  : entry.outcome === 'handoff'
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-caption)]';

            return (
              <li key={entry.id} className="py-3.5 flex items-start gap-3">
                <OutcomeIcon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor} ${
                    entry.outcome === 'handoff' ? 'rtl:-scale-x-100' : ''
                  }`}
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-caption)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {AGENT_NAMES[entry.agent]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Round {entry.round}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatTime(entry.timestamp)}</span>
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5 break-words">
                    {entry.action}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed break-words">
                    {entry.summary}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

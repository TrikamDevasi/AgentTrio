import { AlertTriangle, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import type { AgentActivityEntry, AgentRole } from '../../types/event';

interface AgentActivityProps {
  entries: AgentActivityEntry[];
  emptyMessage?: string;
}

const AGENT_META: Record<AgentRole, { name: string; dotClass: string }> = {
  mastermind: { name: 'Mastermind', dotClass: 'bg-[var(--agent-mastermind)]' },
  workhorse: { name: 'Workhorse', dotClass: 'bg-[var(--agent-workhorse)]' },
  'devils-advocate': { name: "Devil's Advocate", dotClass: 'bg-[var(--agent-advocate)]' },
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
    <section className="panel-card rounded-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 pb-3.5 border-b border-[var(--border-subtle)]">
        <div>
          <h3 className="font-mono text-[11px] uppercase tracking-[0.1em] font-semibold text-[var(--text-secondary)]">
            Handoff &amp; Telemetry Log
          </h3>
        </div>
        <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
          {entries.length} {entries.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] py-10 text-center mx-auto max-w-md leading-relaxed">
          {emptyMessage ||
            "Dispatch an event brief in Create Event to stream live handoffs from Mastermind, Workhorse, and Devil's Advocate."}
        </p>
      ) : (
        <ol
          aria-live="polite"
          aria-relevant="additions"
          className="divide-y divide-[var(--border-subtle)] mt-1"
        >
          {entries.map((entry) => {
            const meta = AGENT_META[entry.agent];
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
                ? 'text-[var(--status-error)]'
                : entry.outcome === 'resolved'
                  ? 'text-[var(--status-success)]'
                  : entry.outcome === 'handoff'
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)]';

            return (
              <li key={entry.id} className="py-3.5 flex items-start gap-3">
                <OutcomeIcon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor} ${
                    entry.outcome === 'handoff' ? 'rtl:-scale-x-100' : ''
                  }`}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                      <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                      {meta.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] tabular-nums">Round {entry.round}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] tabular-nums">
                      {formatTime(entry.timestamp)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5 break-words">
                    {entry.action}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed break-words">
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

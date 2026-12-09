import { Calendar, CheckCircle2, Clock, MapPin, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { formatDateLong, formatDuration, formatMoney } from '../../lib/format';
import { UI_TRANSITION } from '../../lib/motion';
import { validateEventDate } from '../../lib/validation';
import type { CurrencyCode, EventType, PipelineStage } from '../../types/event';
import { StatusBadge } from '../ui/primitives';

export interface LiveBriefDraft {
  title: string;
  eventType: EventType;
  date: string;
  startTime: string;
  endTime: string;
  budget: string;
  currency: CurrencyCode;
  guests: string;
  venue: string;
  notes: string;
}

interface EventBriefPreviewProps {
  draft: LiveBriefDraft;
  stage: PipelineStage;
}

const STAGE_STATUS_MAP: Record<PipelineStage, { label: string; tone: 'neutral' | 'accent' | 'mastermind' | 'workhorse' | 'advocate' | 'success' | 'error' }> = {
  idle: { label: 'Drafting Brief', tone: 'neutral' },
  mastermind: { label: '01 · Mastermind Decomposing', tone: 'mastermind' },
  'workhorse-draft': { label: '02 · Workhorse Drafting', tone: 'workhorse' },
  'devils-advocate': { label: "03 · Devil's Advocate Auditing", tone: 'advocate' },
  'workhorse-revision': { label: '04 · Workhorse Revising', tone: 'workhorse' },
  'final-verification': { label: '05 · Round 2 Verification', tone: 'advocate' },
  completed: { label: 'Plan Generated', tone: 'success' },
  error: { label: 'Run Interrupted', tone: 'error' },
};

export function EventBriefPreview({ draft, stage }: EventBriefPreviewProps) {
  const budgetNum = Number(draft.budget);
  const guestsNum = Number(draft.guests);
  const hasBudget = draft.budget.trim() !== '' && Number.isFinite(budgetNum) && budgetNum > 0;
  const hasGuests = draft.guests.trim() !== '' && Number.isInteger(guestsNum) && guestsNum > 0;
  const perGuest = hasBudget && hasGuests ? budgetNum / guestsNum : null;
  const durationLabel = formatDuration(draft.startTime, draft.endTime);
  const dateValid = Boolean(draft.date) && validateEventDate(draft.date).valid;
  const titleReady = draft.title.trim().length >= 3;
  const budgetReady = Number.isFinite(budgetNum) && budgetNum >= 50 && budgetNum <= 10_000_000;
  const guestsReady = Number.isInteger(guestsNum) && guestsNum >= 2 && guestsNum <= 50_000;

  const statusMeta = STAGE_STATUS_MAP[stage];
  const briefCode = draft.eventType.slice(0, 3).toUpperCase();

  return (
    <motion.aside
      layout
      transition={UI_TRANSITION}
      aria-label="Live event brief preview"
      className="panel-dossier rounded-2xl overflow-hidden lg:sticky lg:top-22"
    >
      {/* Production Dossier Header */}
      <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--text-primary)]">Brief-{briefCode}</span>
          <span aria-hidden="true">·</span>
          <span>Live Preview</span>
        </div>
        <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
      </div>

      {/* Main Identity Block */}
      <div className="p-5 sm:p-6 space-y-5">
        <div className="space-y-2 border-b border-dashed border-[var(--border-default)] pb-5">
          <div className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--accent)] font-semibold">
            {draft.eventType}
          </div>
          <h3 className="font-display text-3xl leading-[1.08] text-[var(--text-primary)] break-words">
            {draft.title.trim() || 'Untitled Event Production'}
          </h3>
          {draft.venue.trim() && (
            <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] pt-0.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="break-words">{draft.venue.trim()}</span>
            </div>
          )}
        </div>

        {/* Key Production Metrics */}
        <dl className="grid grid-cols-2 gap-4">
          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5">
            <dt className="text-[11px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
              Total Budget
            </dt>
            <dd className="font-mono text-xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
              {hasBudget ? formatMoney(budgetNum, draft.currency) : '—'}
            </dd>
            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
              {perGuest !== null
                ? `${formatMoney(perGuest, draft.currency)} / guest`
                : 'Awaiting budget & headcount'}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-3.5">
            <dt className="text-[11px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)] flex items-center gap-1">
              <Users className="w-3 h-3" aria-hidden="true" />
              Guests
            </dt>
            <dd className="font-mono text-xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
              {hasGuests ? guestsNum.toLocaleString('en-US') : '—'}
            </dd>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              {hasGuests
                ? guestsNum >= 150
                  ? 'Large-scale logistics'
                  : guestsNum >= 40
                    ? 'Mid-size group flow'
                    : 'Intimate hospitality'
                : 'Minimum 2 attendees'}
            </div>
          </div>
        </dl>

        {/* Date & Window Metadata */}
        <div className="space-y-2.5 text-xs border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Event Date
            </span>
            <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
              {draft.date ? formatDateLong(draft.date) : 'Not selected'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Run Window
            </span>
            <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
              {draft.startTime}–{draft.endTime}{' '}
              <span className="text-[var(--text-muted)]">({durationLabel})</span>
            </span>
          </div>
        </div>

        {/* Notes Preview */}
        {draft.notes.trim() && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5 text-xs text-[var(--text-secondary)] leading-relaxed">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] mb-1">
              Production Notes
            </div>
            <p className="line-clamp-3">{draft.notes.trim()}</p>
          </div>
        )}

        {/* Brief Readiness Checklist */}
        <div className="border-t border-[var(--border-subtle)] pt-4 space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Pre-Flight Readiness
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { label: 'Event name', ok: titleReady },
              { label: 'Valid date', ok: dateValid },
              { label: 'Budget cap', ok: budgetReady },
              { label: 'Guest count', ok: guestsReady },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex items-center gap-1.5 ${
                  item.ok ? 'text-[var(--status-success)] font-medium' : 'text-[var(--text-caption)]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.aside>
  );
}

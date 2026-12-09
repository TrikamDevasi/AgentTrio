import { ArrowRight, RotateCcw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { parseTimeMinutes } from '../../lib/format';
import { QUICK_PRESETS } from '../../lib/samplePlans';
import { EVENT_LIMITS, getTodayIsoDate, validateEventDate } from '../../lib/validation';
import type { CurrencyCode, EventInput, EventType } from '../../types/event';
import { Button } from '../ui/primitives';
import { EventTypeSelector } from './EventTypeSelector';

interface EventFormProps {
  onSubmit: (input: EventInput) => void;
  isRunning: boolean;
  onResetStream?: () => void;
}

interface FormDraft {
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

const EMPTY_DRAFT: FormDraft = {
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

const FIELD_IDS: Record<string, string> = {
  title: 'event-title',
  date: 'event-date',
  startTime: 'event-start-time',
  endTime: 'event-end-time',
  budget: 'event-budget',
  guests: 'event-guests',
};

export function EventForm({ onSubmit, isRunning, onResetStream }: EventFormProps) {
  const [draft, setDraft] = useState<FormDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof FormDraft>(key: K, val: FormDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const applyPreset = (input: EventInput) => {
    setDraft({
      title: input.title,
      eventType: input.eventType,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      budget: String(input.budget),
      currency: input.currency,
      guests: String(input.guests),
      venue: input.venue,
      notes: input.notes,
    });
    setErrors({});
  };

  const handleClear = () => {
    setDraft(EMPTY_DRAFT);
    setErrors({});
    onResetStream?.();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    const title = draft.title.trim();
    if (title.length < EVENT_LIMITS.TITLE_MIN) {
      nextErrors.title = `Enter an event name (at least ${EVENT_LIMITS.TITLE_MIN} characters).`;
    } else if (title.length > EVENT_LIMITS.TITLE_MAX) {
      nextErrors.title = `Event name must be ${EVENT_LIMITS.TITLE_MAX} characters or fewer.`;
    }

    const dateCheck = validateEventDate(draft.date);
    if (!dateCheck.valid) {
      nextErrors.date = dateCheck.error ?? 'Select a valid event date.';
    }

    const startMin = parseTimeMinutes(draft.startTime);
    const endMin = parseTimeMinutes(draft.endTime);
    if (startMin === null) {
      nextErrors.startTime = 'Enter a valid start time.';
    }
    if (endMin === null) {
      nextErrors.endTime = 'Enter a valid end time.';
    } else if (startMin !== null && endMin - startMin < EVENT_LIMITS.MIN_EVENT_DURATION_MINUTES) {
      nextErrors.endTime = 'End time must be at least 1 hour after start time.';
    }

    const budgetNum = Number(draft.budget);
    if (!draft.budget.trim() || !Number.isFinite(budgetNum) || budgetNum < EVENT_LIMITS.BUDGET_MIN) {
      nextErrors.budget = `Enter a budget of at least ${EVENT_LIMITS.BUDGET_MIN}.`;
    } else if (budgetNum > EVENT_LIMITS.BUDGET_MAX) {
      nextErrors.budget = `Budget exceeds maximum supported limit (${EVENT_LIMITS.BUDGET_MAX.toLocaleString('en-US')}).`;
    }

    const guestsNum = Number(draft.guests);
    if (!draft.guests.trim() || !Number.isInteger(guestsNum) || guestsNum < EVENT_LIMITS.GUESTS_MIN) {
      nextErrors.guests = `Enter a whole number of at least ${EVENT_LIMITS.GUESTS_MIN} guests.`;
    } else if (guestsNum > EVENT_LIMITS.GUESTS_MAX) {
      nextErrors.guests = `Guest count must be ${EVENT_LIMITS.GUESTS_MAX.toLocaleString('en-US')} or fewer.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      const firstId = FIELD_IDS[firstKey];
      if (firstId) {
        requestAnimationFrame(() => {
          document.getElementById(firstId)?.focus();
        });
      }
      return;
    }

    setErrors({});
    onSubmit({
      title,
      eventType: draft.eventType,
      date: draft.date,
      startTime: draft.startTime,
      endTime: draft.endTime,
      budget: Math.round(budgetNum * 100) / 100,
      currency: draft.currency,
      guests: guestsNum,
      venue: draft.venue.trim(),
      notes: draft.notes.trim(),
    });
  };

  const budgetVal = Number(draft.budget);
  const guestsVal = Number(draft.guests);
  const perGuestHint =
    Number.isFinite(budgetVal) && budgetVal > 0 && Number.isFinite(guestsVal) && guestsVal > 0
      ? `${draft.currency} ${(budgetVal / guestsVal).toFixed(2)} per guest`
      : null;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="panel-card rounded-xl p-5 sm:p-7 space-y-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">Event Brief</h2>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Provide your constraints so Mastermind, Workhorse, and Devil&apos;s Advocate can plan
            and audit together.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleClear} disabled={isRunning}>
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
          <span>Clear</span>
        </Button>
      </div>

      {/* Quick Fill Presets */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-[var(--text-caption)]">
          Quick-fill example brief
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={isRunning}
              onClick={() => applyPreset(preset.input)}
              className="text-left px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-default)] text-xs cursor-pointer transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="font-semibold text-[var(--text-primary)]">{preset.label}</span>
              <span className="text-[var(--text-muted)] ml-1.5 tabular-nums">{preset.summary}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Event Name */}
      <div className="space-y-1.5">
        <label htmlFor="event-title" className="block text-sm font-semibold text-[var(--text-primary)]">
          Event Name
        </label>
        <input
          id="event-title"
          name="title"
          type="text"
          value={draft.title}
          onChange={(e) => updateField('title', e.target.value)}
          disabled={isRunning}
          placeholder="e.g. TechSpark Annual College Fest"
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'event-title-error' : undefined}
          className="input-field w-full px-3.5 py-2.5 text-base sm:text-sm rounded-lg"
        />
        {errors.title && (
          <p id="event-title-error" className="text-xs font-medium text-[var(--status-error)]">
            {errors.title}
          </p>
        )}
      </div>

      {/* Event Type Selector */}
      <EventTypeSelector
        value={draft.eventType}
        onChange={(val) => updateField('eventType', val)}
        disabled={isRunning}
      />

      {/* Date & Time Window */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="event-date" className="block text-sm font-semibold text-[var(--text-primary)]">
            Event Date
          </label>
          <input
            id="event-date"
            name="date"
            type="date"
            min={getTodayIsoDate()}
            value={draft.date}
            onChange={(e) => updateField('date', e.target.value)}
            disabled={isRunning}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? 'event-date-error' : undefined}
            className="input-field w-full px-3 py-2.5 text-base sm:text-sm rounded-lg font-mono tabular-nums"
          />
          {errors.date && (
            <p id="event-date-error" className="text-xs font-medium text-[var(--status-error)]">
              {errors.date}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="event-start-time"
            className="block text-sm font-semibold text-[var(--text-primary)]"
          >
            Start Time
          </label>
          <input
            id="event-start-time"
            name="startTime"
            type="time"
            value={draft.startTime}
            onChange={(e) => updateField('startTime', e.target.value)}
            disabled={isRunning}
            aria-invalid={Boolean(errors.startTime)}
            aria-describedby={errors.startTime ? 'event-start-time-error' : undefined}
            className="input-field w-full px-3 py-2.5 text-base sm:text-sm rounded-lg font-mono tabular-nums"
          />
          {errors.startTime && (
            <p
              id="event-start-time-error"
              className="text-xs font-medium text-[var(--status-error)]"
            >
              {errors.startTime}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="event-end-time"
            className="block text-sm font-semibold text-[var(--text-primary)]"
          >
            End Time
          </label>
          <input
            id="event-end-time"
            name="endTime"
            type="time"
            value={draft.endTime}
            onChange={(e) => updateField('endTime', e.target.value)}
            disabled={isRunning}
            aria-invalid={Boolean(errors.endTime)}
            aria-describedby={errors.endTime ? 'event-end-time-error' : undefined}
            className="input-field w-full px-3 py-2.5 text-base sm:text-sm rounded-lg font-mono tabular-nums"
          />
          {errors.endTime && (
            <p id="event-end-time-error" className="text-xs font-medium text-[var(--status-error)]">
              {errors.endTime}
            </p>
          )}
        </div>
      </div>

      {/* Budget & Guest Count */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="event-budget"
              className="block text-sm font-semibold text-[var(--text-primary)]"
            >
              Total Budget
            </label>
            {perGuestHint && (
              <span className="text-xs font-mono tabular-nums text-[var(--text-caption)]">
                {perGuestHint}
              </span>
            )}
          </div>
          <div
            className={`flex rounded-lg border overflow-hidden transition-[border-color,box-shadow] duration-150 focus-within:ring-3 ${
              errors.budget
                ? 'border-[var(--status-error)] focus-within:border-[var(--status-error)] focus-within:ring-[rgba(185,28,28,0.16)]'
                : 'border-[var(--border-input)] hover:border-[var(--text-muted)] focus-within:border-[var(--accent)] focus-within:ring-[var(--focus-ring-soft)]'
            }`}
          >
            <label htmlFor="event-currency" className="sr-only">
              Currency
            </label>
            <select
              id="event-currency"
              value={draft.currency}
              onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
              disabled={isRunning}
              className="bg-[var(--bg-subtle)] border-r border-[var(--border-default)] px-2.5 text-base sm:text-sm font-mono font-medium text-[var(--text-secondary)] focus:outline-2 focus:outline-transparent disabled:cursor-not-allowed"
            >
              <option value="USD">USD</option>
              <option value="INR">INR</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
            </select>
            <input
              id="event-budget"
              name="budget"
              type="number"
              min={EVENT_LIMITS.BUDGET_MIN}
              max={EVENT_LIMITS.BUDGET_MAX}
              step={50}
              value={draft.budget}
              onChange={(e) => updateField('budget', e.target.value)}
              disabled={isRunning}
              placeholder="5000"
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={errors.budget ? 'event-budget-error' : undefined}
              className="w-full px-3 py-2.5 text-base sm:text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] font-mono tabular-nums placeholder:text-[var(--text-caption)] focus:outline-2 focus:outline-transparent disabled:bg-[var(--bg-subtle)] disabled:text-[var(--text-muted)]"
            />
          </div>
          {errors.budget && (
            <p id="event-budget-error" className="text-xs font-medium text-[var(--status-error)]">
              {errors.budget}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="event-guests"
            className="block text-sm font-semibold text-[var(--text-primary)]"
          >
            Number of Guests
          </label>
          <input
            id="event-guests"
            name="guests"
            type="number"
            min={EVENT_LIMITS.GUESTS_MIN}
            max={EVENT_LIMITS.GUESTS_MAX}
            step={1}
            value={draft.guests}
            onChange={(e) => updateField('guests', e.target.value)}
            disabled={isRunning}
            placeholder="150"
            aria-invalid={Boolean(errors.guests)}
            aria-describedby={errors.guests ? 'event-guests-error' : undefined}
            className="input-field w-full px-3.5 py-2.5 text-base sm:text-sm rounded-lg font-mono tabular-nums"
          />
          {errors.guests && (
            <p id="event-guests-error" className="text-xs font-medium text-[var(--status-error)]">
              {errors.guests}
            </p>
          )}
        </div>
      </div>

      {/* Venue & Notes */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="event-venue"
            className="block text-sm font-semibold text-[var(--text-primary)]"
          >
            Venue or Setting <span className="font-normal text-[var(--text-caption)]">(optional)</span>
          </label>
          <input
            id="event-venue"
            name="venue"
            type="text"
            value={draft.venue}
            onChange={(e) => updateField('venue', e.target.value)}
            disabled={isRunning}
            placeholder="e.g. Main Auditorium, Rooftop Terrace, Studio Room 3B"
            className="input-field w-full px-3.5 py-2.5 text-base sm:text-sm rounded-lg"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="event-notes"
            className="block text-sm font-semibold text-[var(--text-primary)]"
          >
            Special Requirements{' '}
            <span className="font-normal text-[var(--text-caption)]">(optional)</span>
          </label>
          <textarea
            id="event-notes"
            name="notes"
            rows={3}
            value={draft.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            disabled={isRunning}
            placeholder="Dietary preferences, live AV equipment, outdoor rain contingency, VIP speakers..."
            className="input-field w-full px-3.5 py-2.5 text-base sm:text-sm rounded-lg resize-y"
          />
        </div>
      </div>

      <div className="pt-3 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)]">
        <p className="text-xs text-[var(--text-caption)]">
          Runs live Mastermind, Workhorse, and Devil&apos;s Advocate review with automatic revision.
        </p>
        <Button type="submit" variant="primary" size="md" disabled={isRunning} className="px-5 py-2.5">
          <span>{isRunning ? 'Agents Collaborating…' : 'Generate Audited Plan'}</span>
          <ArrowRight
            className="w-4 h-4 rtl:-scale-x-100"
            strokeWidth={2}
            absoluteStrokeWidth
            aria-hidden="true"
          />
        </Button>
      </div>
    </form>
  );
}

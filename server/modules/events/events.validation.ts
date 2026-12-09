import type { CurrencyCode, EventInput, EventType } from '../../../src/types/event';
import {
  EVENT_LIMITS,
  VALID_CURRENCIES,
  VALID_EVENT_TYPES,
  validateEventDate,
} from '../../../src/lib/validation';
import { parseTimeToMinutes } from '../../validators/schedule.validator';

export interface InputValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  sanitized?: EventInput;
}

export function validateEventInput(
  raw: Partial<EventInput> | null | undefined,
  todayIso?: string
): InputValidationResult {
  const errors: Record<string, string> = {};

  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: { form: 'Event details payload is required.' } };
  }

  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (title.length < EVENT_LIMITS.TITLE_MIN) {
    errors.title = `Enter an event name of at least ${EVENT_LIMITS.TITLE_MIN} characters.`;
  } else if (title.length > EVENT_LIMITS.TITLE_MAX) {
    errors.title = `Event name must be ${EVENT_LIMITS.TITLE_MAX} characters or fewer.`;
  }

  const eventType = raw.eventType as EventType;
  if (!VALID_EVENT_TYPES.includes(eventType)) {
    errors.eventType = 'Select a valid event type.';
  }

  const date = typeof raw.date === 'string' ? raw.date.trim() : '';
  const dateCheck = validateEventDate(date, todayIso);
  if (!dateCheck.valid) {
    errors.date = dateCheck.error ?? 'Choose a valid event date (YYYY-MM-DD).';
  }

  const startTime = typeof raw.startTime === 'string' ? raw.startTime.trim() : '09:00';
  const endTime = typeof raw.endTime === 'string' ? raw.endTime.trim() : '18:00';
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);

  if (startMin === null) {
    errors.startTime = 'Enter a valid start time (HH:MM).';
  }
  if (endMin === null) {
    errors.endTime = 'Enter a valid end time (HH:MM).';
  }
  if (startMin !== null && endMin !== null && endMin - startMin < 60) {
    errors.endTime = 'End time must be at least 1 hour after start time.';
  }

  const budget = Number(raw.budget);
  if (!Number.isFinite(budget) || budget < EVENT_LIMITS.BUDGET_MIN) {
    errors.budget = `Enter a realistic total budget of at least ${EVENT_LIMITS.BUDGET_MIN}.`;
  } else if (budget > EVENT_LIMITS.BUDGET_MAX) {
    errors.budget = `Budget exceeds maximum supported limit (${EVENT_LIMITS.BUDGET_MAX.toLocaleString('en-US')}).`;
  }

  const currency: CurrencyCode = VALID_CURRENCIES.includes(raw.currency as CurrencyCode)
    ? (raw.currency as CurrencyCode)
    : 'USD';

  const guests = Number(raw.guests);
  if (!Number.isInteger(guests) || guests < EVENT_LIMITS.GUESTS_MIN) {
    errors.guests = `Enter at least ${EVENT_LIMITS.GUESTS_MIN} expected guests.`;
  } else if (guests > EVENT_LIMITS.GUESTS_MAX) {
    errors.guests = `Guest count must be ${EVENT_LIMITS.GUESTS_MAX.toLocaleString('en-US')} or fewer.`;
  }

  const venue = typeof raw.venue === 'string' ? raw.venue.trim().slice(0, EVENT_LIMITS.VENUE_MAX) : '';
  const notes = typeof raw.notes === 'string' ? raw.notes.trim().slice(0, EVENT_LIMITS.NOTES_MAX) : '';

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      title,
      eventType,
      date,
      startTime,
      endTime,
      budget: Math.round(budget * 100) / 100,
      currency,
      guests,
      venue,
      notes,
    },
  };
}

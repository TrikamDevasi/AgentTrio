import type { CurrencyCode, EventType } from '../types/event';

export const VALID_EVENT_TYPES: EventType[] = [
  'College Fest',
  'Workshop',
  'Birthday Party',
  'Tech Conference',
  'Corporate Retreat',
  'Community Meetup',
];

export const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'INR', 'EUR', 'GBP'];

export const EVENT_LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  BUDGET_MIN: 50,
  BUDGET_MAX: 10_000_000,
  GUESTS_MIN: 2,
  GUESTS_MAX: 50_000,
  MIN_EVENT_DURATION_MINUTES: 60,
  VENUE_MAX: 140,
  NOTES_MAX: 600,
} as const;

export interface ParsedCalendarDate {
  year: number;
  month: number;
  day: number;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return days[month - 1] ?? 0;
}

/**
 * Date-only calendar parser (YYYY-MM-DD) without JavaScript Date rollover or UTC shifts.
 */
export function parseCalendarDate(isoDate: string): ParsedCalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (month < 1 || month > 12) return null;

  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) return null;

  return { year, month, day };
}

/**
 * Returns local calendar date in YYYY-MM-DD format.
 * Policy: today's date (`date === todayIso`) is allowed for same-day event planning;
 * strictly earlier calendar dates (`date < todayIso`) are rejected.
 */
export function getTodayIsoDate(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface DateValidationResult {
  valid: boolean;
  error?: string;
}

export function validateEventDate(
  dateStr: string,
  todayIso: string = getTodayIsoDate()
): DateValidationResult {
  const trimmed = (dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { valid: false, error: 'Choose a valid event date (YYYY-MM-DD).' };
  }

  const parsed = parseCalendarDate(trimmed);
  if (!parsed) {
    return { valid: false, error: 'Enter a real calendar date (month/day/leap year).' };
  }

  if (trimmed < todayIso) {
    return { valid: false, error: `Event date cannot be in the past (${todayIso} or later).` };
  }

  return { valid: true };
}

import type { AuditVerdict, BudgetItem, CurrencyCode, ScheduleItem } from '../types/event';

export function isPlanUnverified(verdict: AuditVerdict): boolean {
  return verdict === 'Unresolved Issues' || verdict === 'Needs Revision';
}

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  INR: '₹',
  EUR: '€',
  GBP: '£',
};

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
  return `${CURRENCY_SYMBOLS[currency] ?? '$'}${formatted}`;
}

export function formatDateLong(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function parseTimeMinutes(timeStr: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((timeStr || '').trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function formatDuration(startTime: string, endTime: string): string {
  const s = parseTimeMinutes(startTime);
  const e = parseTimeMinutes(endTime);
  if (s === null || e === null || e <= s) return '—';
  const diff = e - s;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export interface LiveScheduleClash {
  ids: [string, string];
  message: string;
}

export function detectScheduleClashes(items: ScheduleItem[]): LiveScheduleClash[] {
  const parsed = items
    .map((item) => ({
      item,
      start: parseTimeMinutes(item.startTime),
      end: parseTimeMinutes(item.endTime),
    }))
    .filter((x): x is { item: ScheduleItem; start: number; end: number } => x.start !== null && x.end !== null)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const clashes: LiveScheduleClash[] = [];
  for (let i = 0; i < parsed.length - 1; i++) {
    const a = parsed[i];
    const b = parsed[i + 1];
    if (a.end > b.start) {
      clashes.push({
        ids: [a.item.id, b.item.id],
        message: `"${a.item.title}" (${a.item.startTime}–${a.item.endTime}) overlaps "${b.item.title}" (${b.item.startTime}–${b.item.endTime}) by ${a.end - b.start} min.`,
      });
    }
  }
  return clashes;
}

export function calculateBudgetMetrics(items: BudgetItem[], totalBudget: number, guests: number) {
  const totalAllocated = Math.round(
    items.reduce((sum, item) => sum + (Number.isFinite(item.allocated) ? item.allocated : 0), 0) * 100
  ) / 100;
  const remaining = Math.round((totalBudget - totalAllocated) * 100) / 100;
  const utilizationPct = totalBudget > 0 ? Math.round((totalAllocated / totalBudget) * 1000) / 10 : 0;
  const costPerGuest = guests > 0 ? Math.round((totalAllocated / guests) * 100) / 100 : 0;

  return {
    totalAllocated,
    remaining,
    isOverBudget: remaining < 0,
    overrunAmount: remaining < 0 ? Math.abs(remaining) : 0,
    utilizationPct,
    costPerGuest,
  };
}

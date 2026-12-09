import type { EventType, ScheduleItem } from '../../src/types/event';

export interface ScheduleOverlap {
  firstTitle: string;
  secondTitle: string;
  overlapMinutes: number;
  window: string;
}

export interface ScheduleValidationResult {
  valid: boolean;
  overlaps: ScheduleOverlap[];
  issues: string[];
}

export interface ScheduleValidationContext {
  guests?: number;
  eventType?: EventType;
}

export function parseTimeToMinutes(timeStr: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((timeStr || '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function validateSchedule(
  items: ScheduleItem[],
  eventStartTime?: string,
  eventEndTime?: string,
  context?: ScheduleValidationContext
): ScheduleValidationResult {
  const issues: string[] = [];
  const overlaps: ScheduleOverlap[] = [];

  if (!Array.isArray(items) || items.length === 0) {
    return {
      valid: false,
      overlaps: [],
      issues: ['Event schedule contains no time blocks.'],
    };
  }

  const parsed: Array<{ item: ScheduleItem; start: number; end: number }> = [];
  const guests = context?.guests ?? 0;

  for (const item of items) {
    const start = parseTimeToMinutes(item.startTime);
    const end = parseTimeToMinutes(item.endTime);

    if (start === null || end === null) {
      issues.push(
        `Session "${item.title || item.id}" has invalid time format (${item.startTime}–${item.endTime}); expected HH:MM.`
      );
      continue;
    }

    if (end <= start) {
      issues.push(
        `Session "${item.title}" ends at ${item.endTime}, which is not after its start time ${item.startTime} (zero or negative duration).`
      );
      continue;
    }

    const duration = end - start;

    if (typeof item.durationMinutes === 'number') {
      if (!Number.isFinite(item.durationMinutes) || Math.abs(item.durationMinutes - duration) > 1) {
        issues.push(
          `Session "${item.title}" declares ${item.durationMinutes} minutes, which disagrees with its ${item.startTime}–${item.endTime} window (${duration} min).`
        );
      }
    }

    if (duration < 5) {
      issues.push(
        `Session "${item.title}" is unrealistically short (${duration} min); allocate at least 5 minutes.`
      );
    } else if (duration > 360) {
      issues.push(
        `Session "${item.title}" spans ${duration} minutes (>6 hours) without splitting or scheduled breaks.`
      );
    }

    if (item.phase === 'Food & Break') {
      if (guests >= 100 && duration < 15) {
        issues.push(
          `Food/break block "${item.title}" allocates only ${duration} min for ${guests} guests; allow at least 15 minutes to avoid meal bottlenecks.`
        );
      } else if (guests >= 40 && duration < 10) {
        issues.push(
          `Food/break block "${item.title}" allocates only ${duration} min for ${guests} guests; allow at least 10 minutes.`
        );
      }
    }

    parsed.push({ item, start, end });
  }

  const sorted = [...parsed].sort((a, b) => a.start - b.start || a.end - b.end);

  for (let i = 0; i < sorted.length - 1; i++) {
    const current = sorted[i];
    const next = sorted[i + 1];

    if (current.end > next.start) {
      const overlapMinutes = current.end - next.start;
      overlaps.push({
        firstTitle: current.item.title,
        secondTitle: next.item.title,
        overlapMinutes,
        window: `${next.item.startTime}–${current.item.endTime}`,
      });
      issues.push(
        `Timing clash (${overlapMinutes} min): "${current.item.title}" (${current.item.startTime}–${current.item.endTime}) overlaps with "${next.item.title}" (${next.item.startTime}–${next.item.endTime}).`
      );
    }
  }

  const windowStart = eventStartTime ? parseTimeToMinutes(eventStartTime) : null;
  const windowEnd = eventEndTime ? parseTimeToMinutes(eventEndTime) : null;

  if (windowStart !== null && sorted.length > 0) {
    const earliest = sorted[0];
    // Allow setup up to 120 minutes before public start time
    if (earliest.start < windowStart - 120) {
      issues.push(
        `Session "${earliest.item.title}" starts at ${earliest.item.startTime}, more than 2 hours before the event window (${eventStartTime}).`
      );
    }
  }

  if (windowEnd !== null && sorted.length > 0) {
    const latest = sorted.reduce((acc, cur) => (cur.end > acc.end ? cur : acc), sorted[0]);
    // Allow wrap-up up to 60 minutes after event end
    if (latest.end > windowEnd + 60) {
      issues.push(
        `Session "${latest.item.title}" ends at ${latest.item.endTime}, more than 60 minutes past the event end window (${eventEndTime}).`
      );
    }
  }

  return {
    valid: issues.length === 0,
    overlaps,
    issues,
  };
}

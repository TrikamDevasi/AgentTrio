import {
  Briefcase,
  Cake,
  Cpu,
  GraduationCap,
  Hammer,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { EventType } from '../../types/event';

const EVENT_TYPE_OPTIONS: { value: EventType; hint: string; Icon: LucideIcon }[] = [
  { value: 'College Fest', hint: 'Multi-zone campus schedule', Icon: GraduationCap },
  { value: 'Workshop', hint: 'Hands-on tables & sprints', Icon: Hammer },
  { value: 'Birthday Party', hint: 'Hospitality & dining flow', Icon: Cake },
  { value: 'Tech Conference', hint: 'Keynotes, tracks & check-in', Icon: Cpu },
  { value: 'Corporate Retreat', hint: 'Offsite sessions & logistics', Icon: Briefcase },
  { value: 'Community Meetup', hint: 'Compact networking format', Icon: Users },
];

interface EventTypeSelectorProps {
  value: EventType;
  onChange: (value: EventType) => void;
  disabled?: boolean;
}

export function EventTypeSelector({ value, onChange, disabled }: EventTypeSelectorProps) {
  return (
    <fieldset disabled={disabled} className="space-y-2.5">
      <legend className="text-xs font-mono uppercase tracking-[0.08em] text-[var(--text-secondary)] font-semibold">
        Event Type
      </legend>
      <div className="grid grid-cols-1 min-[440px]:grid-cols-2 sm:grid-cols-3 gap-2.5">
        {EVENT_TYPE_OPTIONS.map(({ value: optValue, hint, Icon }) => {
          const selected = value === optValue;
          return (
            <button
              key={optValue}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(optValue)}
              className={`text-left px-3.5 py-3 rounded-xl border transition-[border-color,background-color,box-shadow] duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                selected
                  ? 'border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--text-primary)] shadow-[var(--shadow-control)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    selected ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full ${
                    selected ? 'bg-[var(--accent)]' : 'bg-transparent border border-[var(--border-default)]'
                  }`}
                />
              </div>
              <div className="text-sm font-semibold leading-snug text-[var(--text-primary)]">
                {optValue}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">{hint}</div>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

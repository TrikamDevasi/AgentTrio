import type { EventType } from '../../types/event';

const EVENT_TYPE_OPTIONS: { value: EventType; hint: string }[] = [
  { value: 'College Fest', hint: 'Multi-zone campus schedule & crowds' },
  { value: 'Workshop', hint: 'Hands-on tables, AV & sprint blocks' },
  { value: 'Birthday Party', hint: 'Hospitality, dining & entertainment' },
  { value: 'Tech Conference', hint: 'Keynotes, tracks & registration' },
  { value: 'Corporate Retreat', hint: 'Offsite logistics & team sessions' },
  { value: 'Community Meetup', hint: 'Compact budget & networking flow' },
];

interface EventTypeSelectorProps {
  value: EventType;
  onChange: (value: EventType) => void;
  disabled?: boolean;
}

export function EventTypeSelector({ value, onChange, disabled }: EventTypeSelectorProps) {
  return (
    <fieldset disabled={disabled} className="space-y-2.5">
      <legend className="text-sm font-semibold text-[var(--text-primary)]">Event Type</legend>
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2.5">
        {EVENT_TYPE_OPTIONS.map((opt) => {
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(opt.value)}
              className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                selected
                  ? 'border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--text-primary)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-input)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <div className="text-sm font-semibold leading-snug text-[var(--text-primary)]">
                {opt.value}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">{opt.hint}</div>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

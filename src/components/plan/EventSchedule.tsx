import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  MapPin,
  Plus,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { detectScheduleClashes, formatDuration, parseTimeMinutes } from '../../lib/format';
import { UI_TRANSITION } from '../../lib/motion';
import type { ScheduleItem } from '../../types/event';
import { Button, StatusBadge } from '../ui/primitives';

interface EventScheduleProps {
  items: ScheduleItem[];
  onChange: (nextItems: ScheduleItem[]) => void;
}

const PHASES: Array<'All' | ScheduleItem['phase']> = [
  'All',
  'Setup',
  'Arrival',
  'Main Program',
  'Food & Break',
  'Wrap-Up',
];

const PHASE_ACCENT: Record<
  ScheduleItem['phase'],
  { dot: string; tone: 'neutral' | 'mastermind' | 'accent' | 'workhorse' | 'success'; label: string }
> = {
  Setup: { dot: 'bg-[#77766F]', tone: 'neutral', label: 'Preparation' },
  Arrival: { dot: 'bg-[var(--agent-mastermind)]', tone: 'mastermind', label: 'Registration' },
  'Main Program': { dot: 'bg-[var(--accent)]', tone: 'accent', label: 'Main Event' },
  'Food & Break': { dot: 'bg-[var(--agent-workhorse)]', tone: 'workhorse', label: 'Break & Catering' },
  'Wrap-Up': { dot: 'bg-[var(--status-success)]', tone: 'success', label: 'Closing' },
};

export function EventSchedule({ items, onChange }: EventScheduleProps) {
  const [phaseFilter, setPhaseFilter] = useState<'All' | ScheduleItem['phase']>('All');
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newStart, setNewStart] = useState('14:00');
  const [newEnd, setNewEnd] = useState('14:30');
  const [newPhase, setNewPhase] = useState<ScheduleItem['phase']>('Main Program');
  const [newLocation, setNewLocation] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [items]
  );

  const clashes = useMemo(() => detectScheduleClashes(sortedItems), [sortedItems]);
  const clashingIds = useMemo(() => {
    const set = new Set<string>();
    for (const c of clashes) {
      set.add(c.ids[0]);
      set.add(c.ids[1]);
    }
    return set;
  }, [clashes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedItems.filter((item) => {
      const matchesPhase = phaseFilter === 'All' || item.phase === phaseFilter;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.owner.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q);
      return matchesPhase && matchesQuery;
    });
  }, [sortedItems, phaseFilter, query]);

  const handleAddSession = (e: FormEvent) => {
    e.preventDefault();
    const s = parseTimeMinutes(newStart);
    const en = parseTimeMinutes(newEnd);
    if (newTitle.trim().length < 2) {
      setAddError('Enter a session title.');
      return;
    }
    if (s === null || en === null || en <= s) {
      setAddError('End time must be after start time.');
      return;
    }

    const created: ScheduleItem = {
      id: `sch-custom-${Date.now()}`,
      startTime: newStart,
      endTime: newEnd,
      durationMinutes: en - s,
      title: newTitle.trim(),
      phase: newPhase,
      location: newLocation.trim() || 'Main Area',
      owner: newOwner.trim() || 'Event Lead',
      notes: 'Added by organizer in Command Centre.',
    };

    onChange([...items, created].sort((a, b) => a.startTime.localeCompare(b.startTime)));
    setNewTitle('');
    setNewLocation('');
    setNewOwner('');
    setAddError(null);
    setShowAdd(false);
  };

  const handleDelete = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  return (
    <section className="panel-card rounded-2xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-5 sm:p-6 border-b border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
              Cinematic Run of Show
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--text-primary)]">
                Event Timeline
              </h2>
              {clashes.length === 0 ? (
                <StatusBadge tone="success">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  <span>Clash-free · {items.length} blocks</span>
                </StatusBadge>
              ) : (
                <StatusBadge tone="error">
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {clashes.length} clash{clashes.length > 1 ? 'es' : ''} detected
                  </span>
                </StatusBadge>
              )}
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            aria-expanded={showAdd}
            onClick={() => setShowAdd((prev) => !prev)}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showAdd ? 'Cancel' : 'Add Session'}</span>
          </Button>
        </div>

        {clashes.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-error-border)] bg-[var(--status-error-bg)] p-3.5 space-y-1"
          >
            <div className="text-xs font-semibold text-[var(--status-error)]">
              Scheduling Conflicts Detected
            </div>
            {clashes.map((c, idx) => (
              <p key={idx} className="text-xs text-[var(--status-error)]">
                {c.message}
              </p>
            ))}
          </div>
        )}

        <AnimatePresence initial={false}>
          {showAdd && (
            <motion.form
              key="schedule-add-form"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={UI_TRANSITION}
              onSubmit={handleAddSession}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="new-sch-title"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Session Title
                  </label>
                  <input
                    id="new-sch-title"
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Speaker Soundcheck"
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-sch-start"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Start
                  </label>
                  <input
                    id="new-sch-start"
                    type="time"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-sch-end"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    End
                  </label>
                  <input
                    id="new-sch-end"
                    type="time"
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-sch-phase"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Phase
                  </label>
                  <select
                    id="new-sch-phase"
                    value={newPhase}
                    onChange={(e) => setNewPhase(e.target.value as ScheduleItem['phase'])}
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-lg"
                  >
                    {PHASES.filter((p) => p !== 'All').map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="new-sch-owner"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Owner
                  </label>
                  <input
                    id="new-sch-owner"
                    type="text"
                    value={newOwner}
                    onChange={(e) => setNewOwner(e.target.value)}
                    placeholder="Ops Lead"
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-lg"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  id="new-sch-loc"
                  type="text"
                  aria-label="Session location"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="Location (optional)"
                  className="input-field w-full sm:w-64 px-3 py-1.5 text-base sm:text-sm rounded-lg"
                />
                <div className="flex items-center gap-3">
                  {addError && (
                    <span className="text-xs font-medium text-[var(--status-error)]">{addError}</span>
                  )}
                  <Button type="submit" variant="neutral" size="sm">
                    Save Session
                  </Button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Phase Filters & Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="scroll-region filter-group">
            {PHASES.map((phase) => (
              <button
                key={phase}
                type="button"
                aria-pressed={phaseFilter === phase}
                onClick={() => setPhaseFilter(phase)}
                className="filter-tab"
              >
                {phase}
              </button>
            ))}
          </div>

          <div className="relative md:w-64">
            <Search
              className="w-4 h-4 text-[var(--text-caption)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="schedule-search" className="sr-only">
              Filter schedule sessions
            </label>
            <input
              id="schedule-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sessions, rooms, owners…"
              className="input-field w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Vertical Editorial Timeline */}
      {filtered.length === 0 ? (
        <div className="py-12 px-4 text-center text-sm text-[var(--text-muted)]">
          No sessions match this filter.
        </div>
      ) : (
        <div className="p-5 sm:p-6">
          <ol className="relative space-y-3 before:content-[''] before:absolute before:left-[11px] sm:before:left-[126px] before:top-3 before:bottom-3 before:w-px before:bg-[var(--border-subtle)]">
            {filtered.map((item) => {
              const hasClash = clashingIds.has(item.id);
              const meta = PHASE_ACCENT[item.phase] ?? PHASE_ACCENT['Main Program'];
              const isExpanded = expandedId === item.id;
              const duration = formatDuration(item.startTime, item.endTime);

              return (
                <li key={item.id} className="relative flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-5 pl-7 sm:pl-0">
                  {/* Left Time Column (Desktop) */}
                  <div className="sm:w-[110px] shrink-0 sm:text-right pt-0.5 sm:pt-3">
                    <div className="font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                      {item.startTime}–{item.endTime}
                    </div>
                    <div className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      {duration}
                    </div>
                  </div>

                  {/* Timeline Marker */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-[7px] sm:left-[122px] top-2 sm:top-4 w-2.5 h-2.5 rounded-full ring-4 ring-[var(--bg-surface)] ${
                      hasClash ? 'bg-[var(--status-error)]' : meta.dot
                    }`}
                  />

                  {/* Expandable Session Card */}
                  <div
                    className={`flex-1 min-w-0 rounded-xl border transition-colors ${
                      hasClash
                        ? 'border-[var(--status-error-border)] bg-[var(--status-error-bg)]'
                        : isExpanded
                          ? 'border-[var(--border-default)] bg-[var(--bg-muted)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)]'
                    }`}
                  >
                    <div className="p-3.5 sm:p-4 flex items-start justify-between gap-3">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="flex-1 text-left min-w-0 cursor-pointer space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge tone={hasClash ? 'error' : meta.tone}>
                            {item.phase} · {meta.label}
                          </StatusBadge>
                          {hasClash && (
                            <span className="text-[11px] font-mono font-semibold text-[var(--status-error)]">
                              OVERLAP
                            </span>
                          )}
                        </div>
                        <div className="text-sm sm:text-base font-semibold text-[var(--text-primary)] break-words">
                          {item.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3" aria-hidden="true" />
                            {item.owner}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" aria-hidden="true" />
                            {item.location}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : item.id)}
                          aria-label={isExpanded ? `Collapse ${item.title}` : `Expand ${item.title}`}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-150 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(item.id)}
                          aria-label={`Remove session ${item.title}`}
                          className="p-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] space-y-1.5">
                        <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                          Production Cue &amp; Execution Notes
                        </div>
                        <p className="leading-relaxed">
                          {item.notes || 'Standard transition and cue execution.'}
                        </p>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}

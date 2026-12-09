import { AlertTriangle, CheckCircle2, Plus, Search, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { detectScheduleClashes, formatDuration, parseTimeMinutes } from '../../lib/format';
import { UI_TRANSITION } from '../../lib/motion';
import type { ScheduleItem } from '../../types/event';
import { Button } from '../ui/primitives';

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

export function EventSchedule({ items, onChange }: EventScheduleProps) {
  const [phaseFilter, setPhaseFilter] = useState<'All' | ScheduleItem['phase']>('All');
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);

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
      title: newTitle.trim(),
      phase: newPhase,
      location: newLocation.trim() || 'Main Area',
      owner: newOwner.trim() || 'Event Lead',
      notes: 'Added by organizer in Plan Studio.',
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
    <section className="panel-card rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Run of Show Schedule
            </h2>
            <div className="flex items-center gap-2 text-xs mt-1">
              {clashes.length === 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[var(--status-success)] font-medium">
                  <CheckCircle2
                    className="w-3.5 h-3.5 shrink-0"
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden="true"
                  />
                  Verified clash-free across {items.length} time blocks
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[var(--status-error)] font-semibold">
                  <AlertTriangle
                    className="w-3.5 h-3.5 shrink-0"
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden="true"
                  />
                  {clashes.length} timing clash{clashes.length > 1 ? 'es' : ''} detected
                </span>
              )}
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            aria-expanded={showAdd}
            onClick={() => setShowAdd((prev) => !prev)}
            className="px-3.5 py-2"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />
            <span>{showAdd ? 'Cancel' : 'Add Session'}</span>
          </Button>
        </div>

        {clashes.length > 0 && (
          <div
            role="alert"
            className="rounded-lg border border-[var(--status-error-border)] bg-[var(--status-error-bg)] p-3.5 space-y-1"
          >
            <div className="text-xs font-semibold text-red-950">Schedule Overlaps Detected</div>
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
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3"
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
                    placeholder="e.g. VIP Photo Op"
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm rounded-md"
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
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums rounded-md"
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
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums rounded-md"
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
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-md"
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
                    placeholder="Stage Lead"
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-md"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex-1 min-w-[200px]">
                  <label htmlFor="new-sch-location" className="sr-only">
                    Location
                  </label>
                  <input
                    id="new-sch-location"
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="Location (optional, e.g. Main Hall)"
                    className="input-field w-full sm:max-w-xs px-3 py-1.5 text-base sm:text-sm rounded-md"
                  />
                </div>
                <div className="flex items-center gap-3">
                  {addError && (
                    <span className="text-xs font-medium text-[var(--status-error)]">
                      {addError}
                    </span>
                  )}
                  <Button type="submit" variant="neutral" size="sm">
                    Save Session
                  </Button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Filter & Search Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

          <div className="relative sm:w-64">
            <Search
              className="w-4 h-4 text-[var(--text-caption)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              absoluteStrokeWidth
              aria-hidden="true"
            />
            <label htmlFor="schedule-search" className="sr-only">
              Filter schedule
            </label>
            <input
              id="schedule-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sessions, owners…"
              className="input-field w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-lg"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 px-6 text-center text-sm text-[var(--text-muted)]">
          No schedule blocks match your current filter.
        </div>
      ) : (
        <>
          {/* Mobile stacked timeline (<768px) */}
          <ul className="divide-y divide-[var(--border-subtle)] md:hidden">
            {filtered.map((item) => {
              const isClashing = clashingIds.has(item.id);
              return (
                <li
                  key={item.id}
                  className={`p-4 space-y-2 ${isClashing ? 'bg-[var(--status-error-bg)]' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                          {item.startTime} – {item.endTime}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--text-caption)]">
                          ({formatDuration(item.startTime, item.endTime)})
                        </span>
                        <span className="text-[var(--text-muted)]">· {item.phase}</span>
                      </div>
                      {isClashing && (
                        <div className="text-xs font-semibold text-[var(--status-error)]">
                          Time Clash
                        </div>
                      )}
                    </div>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Remove session ${item.title}`}
                      className="p-2"
                    >
                      <Trash2
                        className="w-4 h-4"
                        strokeWidth={1.75}
                        absoluteStrokeWidth
                        aria-hidden="true"
                      />
                    </Button>
                  </div>

                  <div className="font-semibold text-sm text-[var(--text-primary)] break-words">
                    {item.title}
                  </div>
                  {item.notes && (
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">{item.notes}</p>
                  )}
                  <div className="text-xs text-[var(--text-caption)] pt-0.5">
                    <span className="font-medium text-[var(--text-secondary)]">
                      {item.location}
                    </span>{' '}
                    · {item.owner}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop table (>=768px) */}
          <div
            tabIndex={0}
            role="region"
            aria-label="Run of show schedule table"
            className="scroll-region hidden md:block overflow-x-auto"
          >
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="table-head">
                  <th className="py-3 px-4 w-36">Time Window</th>
                  <th className="py-3 px-4 w-20">Duration</th>
                  <th className="py-3 px-4">Session &amp; Operational Notes</th>
                  <th className="py-3 px-4 w-32">Phase</th>
                  <th className="py-3 px-4 w-44">Location &amp; Owner</th>
                  <th className="py-3 px-4 w-12 text-right">
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {filtered.map((item) => {
                  const isClashing = clashingIds.has(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={
                        isClashing
                          ? 'bg-[var(--status-error-bg)] hover:bg-red-100/70 transition-colors duration-100'
                          : 'table-row'
                      }
                    >
                      <td className="py-3.5 px-4 align-top font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                        {item.startTime} – {item.endTime}
                        {isClashing && (
                          <div className="text-xs font-sans font-semibold text-[var(--status-error)] mt-0.5">
                            Time Clash
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top font-mono text-xs tabular-nums text-[var(--text-caption)] whitespace-nowrap">
                        {formatDuration(item.startTime, item.endTime)}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold text-[var(--text-primary)] break-words">
                          {item.title}
                        </div>
                        {item.notes && (
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                            {item.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
                        {item.phase}
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-[var(--text-muted)]">
                        <div className="font-medium text-[var(--text-primary)]">
                          {item.location}
                        </div>
                        <div className="text-[var(--text-caption)] mt-0.5">{item.owner}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDelete(item.id)}
                          aria-label={`Remove session ${item.title}`}
                          className="p-2"
                        >
                          <Trash2
                            className="w-4 h-4"
                            strokeWidth={1.75}
                            absoluteStrokeWidth
                            aria-hidden="true"
                          />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

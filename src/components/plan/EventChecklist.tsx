import { Plus, Search, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState, type FormEvent } from 'react';
import { UI_TRANSITION } from '../../lib/motion';
import type { ChecklistItem } from '../../types/event';
import { Button } from '../ui/primitives';

interface EventChecklistProps {
  items: ChecklistItem[];
  onChange: (nextItems: ChecklistItem[]) => void;
}

const CATEGORIES: Array<'All' | ChecklistItem['category']> = [
  'All',
  'Venue',
  'Catering',
  'AV & Tech',
  'Marketing & Guests',
  'Operations',
  'Safety & Contingency',
];

export function EventChecklist({ items, onChange }: EventChecklistProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | ChecklistItem['category']>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done'>('all');
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [newTask, setNewTask] = useState('');
  const [newCategory, setNewCategory] = useState<ChecklistItem['category']>('Operations');
  const [newPriority, setNewPriority] = useState<ChecklistItem['priority']>('High');
  const [newDue, setNewDue] = useState('T-3 days');
  const [newOwner, setNewOwner] = useState('');

  const completedCount = items.filter((i) => i.completed).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchCat = categoryFilter === 'All' || item.category === categoryFilter;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'open' && !item.completed) ||
        (statusFilter === 'done' && item.completed);
      const matchQuery =
        !q ||
        item.task.toLowerCase().includes(q) ||
        item.owner.toLowerCase().includes(q) ||
        item.dueWindow.toLowerCase().includes(q);
      return matchCat && matchStatus && matchQuery;
    });
  }, [items, categoryFilter, statusFilter, query]);

  const toggleItem = (id: string) => {
    onChange(items.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item)));
  };

  const deleteItem = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (newTask.trim().length < 3) return;
    const created: ChecklistItem = {
      id: `chk-custom-${Date.now()}`,
      task: newTask.trim(),
      category: newCategory,
      priority: newPriority,
      dueWindow: newDue.trim() || 'T-1 day',
      owner: newOwner.trim() || 'Event Organizer',
      completed: false,
    };
    onChange([created, ...items]);
    setNewTask('');
    setNewOwner('');
    setShowAdd(false);
  };

  return (
    <section className="panel-card rounded-xl overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Operational Checklist
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              {completedCount} of {items.length} tasks completed · Saved automatically
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            aria-expanded={showAdd}
            onClick={() => setShowAdd((prev) => !prev)}
            className="px-3.5 py-2"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} absoluteStrokeWidth aria-hidden="true" />
            <span>{showAdd ? 'Cancel' : 'Add Task'}</span>
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {showAdd && (
            <motion.form
              key="checklist-add-form"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={UI_TRANSITION}
              onSubmit={handleAdd}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                <div className="sm:col-span-3">
                  <label
                    htmlFor="new-chk-task"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Task Description
                  </label>
                  <input
                    id="new-chk-task"
                    type="text"
                    required
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    placeholder="e.g. Confirm generator fuel level with facilities"
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm rounded-md"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-chk-cat"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="new-chk-cat"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ChecklistItem['category'])}
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-md"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="new-chk-due"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Due Window
                  </label>
                  <input
                    id="new-chk-due"
                    type="text"
                    value={newDue}
                    onChange={(e) => setNewDue(e.target.value)}
                    placeholder="T-2 days"
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums rounded-md"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-chk-owner"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Owner
                  </label>
                  <input
                    id="new-chk-owner"
                    type="text"
                    value={newOwner}
                    onChange={(e) => setNewOwner(e.target.value)}
                    placeholder="Ops Lead"
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-md"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">Priority:</span>
                  {(['Critical', 'High', 'Medium'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={newPriority === p}
                      onClick={() => setNewPriority(p)}
                      className={`px-2.5 py-1 rounded-md border cursor-pointer transition-colors duration-150 ${
                        newPriority === p
                          ? 'bg-[var(--text-primary)] text-white border-[var(--text-primary)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:border-[var(--border-input)]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <Button type="submit" variant="neutral" size="sm">
                  Save Task
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="scroll-region filter-group">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
                className="filter-tab"
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="filter-group">
              {(['all', 'open', 'done'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={statusFilter === st}
                  onClick={() => setStatusFilter(st)}
                  className="filter-tab capitalize"
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:w-52 min-w-[160px]">
              <Search
                className="w-4 h-4 text-[var(--text-caption)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                absoluteStrokeWidth
                aria-hidden="true"
              />
              <label htmlFor="checklist-search" className="sr-only">
                Search tasks
              </label>
              <input
                id="checklist-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tasks…"
                className="input-field w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-lg"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Checklist Rows */}
      {filtered.length === 0 ? (
        <div className="py-12 px-6 text-center text-sm text-[var(--text-muted)]">
          No checklist tasks match your current filters.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {filtered.map((item) => (
            <li
              key={item.id}
              className="table-row px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3 sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={`chk-${item.id}`}
                  className="flex items-start gap-3 cursor-pointer py-0.5"
                >
                  <input
                    id={`chk-${item.id}`}
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => toggleItem(item.id)}
                    className="mt-0.5 w-4 h-4 rounded border-[var(--border-input)] accent-[var(--accent)] cursor-pointer shrink-0"
                  />
                  <span
                    className={`block text-sm font-medium break-words transition-colors duration-150 ${
                      item.completed
                        ? 'line-through text-[var(--text-caption)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {item.task}
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-caption)] mt-1 ps-7">
                  <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                    {item.dueWindow}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.owner}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      item.priority === 'Critical'
                        ? 'font-semibold text-[var(--status-error)]'
                        : item.priority === 'High'
                          ? 'font-medium text-[var(--status-warning)]'
                          : 'text-[var(--text-caption)]'
                    }
                  >
                    {item.priority} priority
                  </span>
                </div>
              </div>

              <Button
                variant="danger"
                size="sm"
                onClick={() => deleteItem(item.id)}
                aria-label={`Delete task ${item.task}`}
                className="p-2 shrink-0"
              >
                <Trash2
                  className="w-4 h-4"
                  strokeWidth={1.75}
                  absoluteStrokeWidth
                  aria-hidden="true"
                />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

import {
  CheckCircle2,
  Circle,
  Columns3,
  List,
  Play,
  Plus,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { UI_TRANSITION } from '../../lib/motion';
import type { ChecklistItem } from '../../types/event';
import { Button, StatusBadge } from '../ui/primitives';

interface EventChecklistProps {
  items: ChecklistItem[];
  onChange: (nextItems: ChecklistItem[]) => void;
  planId?: string;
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

type ColumnKey = 'todo' | 'in_progress' | 'completed';

export function EventChecklist({ items, onChange, planId = 'default' }: EventChecklistProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | ChecklistItem['category']>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done'>('all');
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const storageKey = `agent_trio_inprogress_${planId}`;
  const [inProgressIds, setInProgressIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      setInProgressIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setInProgressIds([]);
    }
  }, [storageKey]);

  const persistInProgress = (nextIds: string[]) => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextIds));
    } catch {
      // Ignore storage quota errors
    }
  };

  const [newTask, setNewTask] = useState('');
  const [newCategory, setNewCategory] = useState<ChecklistItem['category']>('Operations');
  const [newPriority, setNewPriority] = useState<ChecklistItem['priority']>('High');
  const [newDue, setNewDue] = useState('T-3 days');
  const [newOwner, setNewOwner] = useState('');

  const completedCount = useMemo(() => items.filter((i) => i.completed).length, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchCat = categoryFilter === 'All' || item.category === categoryFilter;
      const matchStatus =
        viewMode === 'kanban' ||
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
  }, [items, categoryFilter, statusFilter, viewMode, query]);

  const columns = useMemo(() => {
    const inProgSet = new Set(inProgressIds);
    const todo: ChecklistItem[] = [];
    const in_progress: ChecklistItem[] = [];
    const completed: ChecklistItem[] = [];

    for (const item of filtered) {
      if (item.completed) {
        completed.push(item);
      } else if (inProgSet.has(item.id)) {
        in_progress.push(item);
      } else {
        todo.push(item);
      }
    }

    return { todo, in_progress, completed };
  }, [filtered, inProgressIds]);

  const moveItemTo = (id: string, target: ColumnKey) => {
    if (target === 'completed') {
      setInProgressIds((prev) => {
        const next = prev.filter((x) => x !== id);
        persistInProgress(next);
        return next;
      });
      onChange(items.map((item) => (item.id === id ? { ...item, completed: true } : item)));
    } else if (target === 'in_progress') {
      setInProgressIds((prev) => {
        const next = prev.includes(id) ? prev : [...prev, id];
        persistInProgress(next);
        return next;
      });
      onChange(items.map((item) => (item.id === id ? { ...item, completed: false } : item)));
    } else {
      setInProgressIds((prev) => {
        const next = prev.filter((x) => x !== id);
        persistInProgress(next);
        return next;
      });
      onChange(items.map((item) => (item.id === id ? { ...item, completed: false } : item)));
    }
  };

  const toggleItem = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (!target) return;
    moveItemTo(id, target.completed ? 'todo' : 'completed');
  };

  const deleteItem = (id: string) => {
    setInProgressIds((prev) => {
      const next = prev.filter((x) => x !== id);
      persistInProgress(next);
      return next;
    });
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

  const renderTaskCard = (item: ChecklistItem, colKey: ColumnKey) => (
    <li
      key={item.id}
      className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
        item.completed
          ? 'bg-[var(--bg-muted)] border-[var(--border-subtle)] opacity-85'
          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-default)] shadow-[var(--shadow-control)]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge
            tone={
              item.priority === 'Critical'
                ? 'error'
                : item.priority === 'High'
                  ? 'warning'
                  : 'neutral'
            }
          >
            {item.priority}
          </StatusBadge>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">{item.category}</span>
        </div>

        <Button
          variant="danger"
          size="sm"
          onClick={() => deleteItem(item.id)}
          aria-label={`Delete task ${item.task}`}
          className="p-1"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
      </div>

      <p
        className={`text-sm font-medium leading-snug break-words ${
          item.completed ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
        }`}
      >
        {item.task}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1">
          <User className="w-3 h-3" aria-hidden="true" />
          {item.owner}
        </span>
        <span className="font-mono tabular-nums">{item.dueWindow}</span>
      </div>

      <div className="flex items-center gap-1.5 pt-0.5">
        {colKey !== 'todo' && (
          <button
            type="button"
            onClick={() => moveItemTo(item.id, 'todo')}
            className="text-[11px] font-medium px-2 py-1 rounded-md border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
          >
            To Do
          </button>
        )}
        {colKey !== 'in_progress' && (
          <button
            type="button"
            onClick={() => moveItemTo(item.id, 'in_progress')}
            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md border border-[var(--agent-workhorse-border)] bg-[var(--agent-workhorse-bg)] text-[#9B6B1E] cursor-pointer"
          >
            <Play className="w-2.5 h-2.5" aria-hidden="true" />
            In Progress
          </button>
        )}
        {colKey !== 'completed' && (
          <button
            type="button"
            onClick={() => moveItemTo(item.id, 'completed')}
            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)] cursor-pointer ml-auto"
          >
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            Complete
          </button>
        )}
      </div>
    </li>
  );

  return (
    <section className="panel-card rounded-2xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
              Production Checklist
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--text-primary)]">
                Operational Readiness
              </h2>
              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                {completedCount} / {items.length} completed
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="filter-group" role="group" aria-label="Checklist view layout">
              <button
                type="button"
                aria-pressed={viewMode === 'kanban'}
                onClick={() => setViewMode('kanban')}
                className="filter-tab inline-flex items-center gap-1.5"
              >
                <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Board</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className="filter-tab inline-flex items-center gap-1.5"
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>List</span>
              </button>
            </div>

            <Button
              variant="primary"
              size="sm"
              aria-expanded={showAdd}
              onClick={() => setShowAdd((prev) => !prev)}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showAdd ? 'Cancel' : 'Add Task'}</span>
            </Button>
          </div>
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
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4 space-y-3"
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
                    placeholder="e.g. Confirm generator fuel reserve"
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm rounded-lg"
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
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-lg"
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
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm font-mono tabular-nums rounded-lg"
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
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-lg"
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
                      className={`px-2.5 py-1 rounded-md border cursor-pointer transition-colors ${
                        newPriority === p
                          ? 'bg-[var(--text-primary)] text-white border-[var(--text-primary)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)]'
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
          <div role="group" aria-label="Filter checklist by category" className="scroll-region filter-group">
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
            {viewMode === 'list' && (
              <div role="group" aria-label="Filter checklist by status" className="filter-group">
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
            )}

            <div className="relative flex-1 sm:w-56 min-w-[180px]">
              <Search
                className="w-4 h-4 text-[var(--text-caption)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="checklist-search" className="sr-only">
                Filter checklist tasks
              </label>
              <input
                id="checklist-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tasks or owners…"
                className="input-field w-full pl-9 pr-3 py-1.5 text-base sm:text-sm rounded-lg"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Board / List Content */}
      {filtered.length === 0 ? (
        <div className="py-12 px-4 text-center text-sm text-[var(--text-muted)]">
          No tasks match the current filter.
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-4 items-start bg-[var(--bg-muted)]/60">
          {(
            [
              { key: 'todo', label: 'To Do', list: columns.todo, accent: 'bg-[#77766F]' },
              { key: 'in_progress', label: 'In Progress', list: columns.in_progress, accent: 'bg-[var(--agent-workhorse)]' },
              { key: 'completed', label: 'Completed', list: columns.completed, accent: 'bg-[var(--status-success)]' },
            ] as const
          ).map((col) => (
            <div
              key={col.key}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${col.accent}`} aria-hidden="true" />
                  <h3 className="font-mono text-[11px] uppercase tracking-[0.1em] font-semibold text-[var(--text-primary)]">
                    {col.label}
                  </h3>
                </div>
                <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                  {col.list.length}
                </span>
              </div>

              {col.list.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-default)] py-8 px-3 text-center text-xs text-[var(--text-caption)]">
                  No tasks in {col.label}
                </div>
              ) : (
                <ul className="space-y-2.5">{col.list.map((item) => renderTaskCard(item, col.key))}</ul>
              )}
            </div>
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {filtered.map((item) => {
            const isInProg = !item.completed && inProgressIds.includes(item.id);
            return (
              <li
                key={item.id}
                className={`px-5 py-3.5 flex items-start justify-between gap-4 transition-colors ${
                  item.completed ? 'bg-[var(--bg-muted)]' : 'hover:bg-[var(--bg-hover)]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.completed}
                    aria-label={`Mark "${item.task}" as ${item.completed ? 'incomplete' : 'completed'}`}
                    onClick={() => toggleItem(item.id)}
                    className="mt-0.5 cursor-pointer text-[var(--text-muted)] hover:text-[var(--accent)]"
                  >
                    {item.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-[var(--status-success)]" aria-hidden="true" />
                    ) : (
                      <Circle className="w-5 h-5" aria-hidden="true" />
                    )}
                  </button>
                  <div className="min-w-0 space-y-1">
                    <div
                      className={`text-sm font-medium ${
                        item.completed
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {item.task}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>{item.category}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{item.dueWindow}</span>
                      <span>·</span>
                      <span>{item.owner}</span>
                      {isInProg && <StatusBadge tone="workhorse">In Progress</StatusBadge>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge
                    tone={
                      item.priority === 'Critical'
                        ? 'error'
                        : item.priority === 'High'
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {item.priority}
                  </StatusBadge>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => deleteItem(item.id)}
                    aria-label={`Delete task ${item.task}`}
                    className="p-1.5"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

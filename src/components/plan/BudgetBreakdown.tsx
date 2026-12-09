import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { calculateBudgetMetrics, formatMoney } from '../../lib/format';
import { UI_TRANSITION } from '../../lib/motion';
import type { BudgetItem, CurrencyCode } from '../../types/event';
import { Button, StatusBadge } from '../ui/primitives';

interface BudgetBreakdownProps {
  items: BudgetItem[];
  totalBudget: number;
  currency: CurrencyCode;
  guests: number;
  onChange: (nextItems: BudgetItem[]) => void;
}

const SEGMENT_COLORS = [
  'bg-[#191B1A]',
  'bg-[#8069D8]',
  'bg-[#D49A43]',
  'bg-[#34866A]',
  'bg-[#E56B50]',
  'bg-[#77766F]',
  'bg-[#A8A295]',
];

export function BudgetBreakdown({
  items,
  totalBudget,
  currency,
  guests,
  onChange,
}: BudgetBreakdownProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newScope, setNewScope] = useState('');
  const [newPriority, setNewPriority] = useState<BudgetItem['priority']>('High');
  const [formErr, setFormErr] = useState<string | null>(null);

  const metrics = calculateBudgetMetrics(items, totalBudget, guests);
  const statusInfo = metrics.isOverBudget
    ? { label: 'Over Budget', tone: 'error' as const }
    : metrics.utilizationPct >= 92
      ? { label: 'Near Limit', tone: 'warning' as const }
      : { label: 'On Track', tone: 'success' as const };

  const handleAmountChange = (id: string, raw: string) => {
    const num = Number(raw);
    if (Number.isNaN(num) || num < 0) return;
    const rounded = Math.round(num * 100) / 100;
    onChange(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              allocated: rounded,
              percentage: totalBudget > 0 ? Math.round((rounded / totalBudget) * 1000) / 10 : 0,
            }
          : item
      )
    );
  };

  const handleDelete = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const amountNum = Number(newAmount);
    if (newCategory.trim().length < 2) {
      setFormErr('Enter a category name.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setFormErr('Enter a positive allocation amount.');
      return;
    }

    const allocated = Math.round(amountNum * 100) / 100;
    const created: BudgetItem = {
      id: `bud-custom-${Date.now()}`,
      category: newCategory.trim(),
      allocated,
      percentage: totalBudget > 0 ? Math.round((allocated / totalBudget) * 1000) / 10 : 0,
      vendorOrScope: newScope.trim() || 'Organizer allocation',
      priority: newPriority,
      notes: 'Added in Command Centre.',
    };

    onChange([...items, created]);
    setNewCategory('');
    setNewAmount('');
    setNewScope('');
    setFormErr(null);
    setShowAdd(false);
  };

  return (
    <section className="panel-card rounded-2xl overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-[var(--border-subtle)] space-y-6">
        {/* Header & Action */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
              Budget Intelligence Canvas
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--text-primary)]">
                Financial Allocation
              </h2>
              <StatusBadge tone={statusInfo.tone}>
                {metrics.isOverBudget ? (
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{statusInfo.label}</span>
              </StatusBadge>
              <StatusBadge tone="neutral">AI-GENERATED ESTIMATES</StatusBadge>
            </div>
            <p className="text-xs text-[var(--text-muted)] pt-1">
              Line-item amounts are AI-generated estimates, not verified vendor quotes. Edit amounts
              below as you confirm actual bookings.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            aria-expanded={showAdd}
            onClick={() => setShowAdd((prev) => !prev)}
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showAdd ? 'Cancel' : 'Add Line Item'}</span>
          </Button>
        </div>

        {/* Hero 3-Figure Financial Summary */}
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4">
            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
              Total Budget
            </dt>
            <dd className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-primary)] mt-1">
              {formatMoney(totalBudget, currency)}
            </dd>
            <div className="text-xs text-[var(--text-muted)] mt-1">
              Hard cap across {guests.toLocaleString('en-US')} guests
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4">
            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
              Allocated
            </dt>
            <dd
              className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums mt-1 ${
                metrics.isOverBudget ? 'text-[var(--status-error)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {formatMoney(metrics.totalAllocated, currency)}
            </dd>
            <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-1">
              {metrics.utilizationPct.toFixed(1)}% of cap · {formatMoney(metrics.costPerGuest, currency)}/guest
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] p-4">
            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
              {metrics.isOverBudget ? 'Budget Overrun' : 'Remaining'}
            </dt>
            <dd
              className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums mt-1 ${
                metrics.isOverBudget
                  ? 'text-[var(--status-error)]'
                  : 'text-[var(--status-success)]'
              }`}
            >
              {formatMoney(metrics.isOverBudget ? metrics.overrunAmount : metrics.remaining, currency)}
            </dd>
            <div className="text-xs text-[var(--text-muted)] mt-1">
              {metrics.isOverBudget ? 'Trim categories below cap' : 'Available unallocated buffer'}
            </div>
          </div>
        </dl>

        {/* Segmented Budget Composition Rail */}
        <div className="space-y-3">
          <div className="h-3.5 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden flex p-0.5 gap-0.5">
            {items.map((item, idx) => {
              const denom = Math.max(totalBudget, metrics.totalAllocated, 1);
              const pct = (item.allocated / denom) * 100;
              return (
                <div
                  key={item.id}
                  title={`${item.category}: ${formatMoney(item.allocated, currency)}`}
                  className={`${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]} h-full first:rounded-l-full last:rounded-r-full`}
                  style={{ width: `${Math.max(pct, 0.8)}%` }}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)]">
            {items.map((item, idx) => {
              const pct = totalBudget > 0 ? Math.round((item.allocated / totalBudget) * 1000) / 10 : 0;
              return (
                <span key={item.id} className="inline-flex items-center gap-1.5 tabular-nums">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`}
                    aria-hidden="true"
                  />
                  <span className="text-[var(--text-secondary)] font-medium">{item.category}</span>
                  <span className="font-mono text-[var(--text-muted)]">{pct.toFixed(1)}%</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Add Line Item Drawer */}
        <AnimatePresence initial={false}>
          {showAdd && (
            <motion.form
              key="budget-add-form"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={UI_TRANSITION}
              onSubmit={handleAdd}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="new-bud-cat"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Category
                  </label>
                  <input
                    id="new-bud-cat"
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="e.g. Photography"
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-bud-amt"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Amount ({currency})
                  </label>
                  <input
                    id="new-bud-amt"
                    type="number"
                    min={1}
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="250"
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm font-mono tabular-nums rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-bud-scope"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Vendor / Scope
                  </label>
                  <input
                    id="new-bud-scope"
                    type="text"
                    value={newScope}
                    onChange={(e) => setNewScope(e.target.value)}
                    placeholder="4-hour event photographer"
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-bud-pri"
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Priority
                  </label>
                  <select
                    id="new-bud-pri"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as BudgetItem['priority'])}
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-lg"
                  >
                    <option value="Essential">Essential</option>
                    <option value="High">High</option>
                    <option value="Flexible">Flexible</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3">
                {formErr && (
                  <span className="text-xs font-medium text-[var(--status-error)]">{formErr}</span>
                )}
                <Button type="submit" variant="neutral" size="sm">
                  Save Line Item
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>

      {/* Category Ledger Rows */}
      <ul className="divide-y divide-[var(--border-subtle)]">
        {items.map((item, idx) => {
          const share = totalBudget > 0 ? Math.round((item.allocated / totalBudget) * 1000) / 10 : 0;
          const perGuest = guests > 0 ? item.allocated / guests : 0;
          const barColor = SEGMENT_COLORS[idx % SEGMENT_COLORS.length];

          return (
            <li key={item.id} className="p-4 sm:p-5 hover:bg-[var(--bg-hover)] transition-colors space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${barColor}`} aria-hidden="true" />
                    <span className="text-sm sm:text-base font-semibold text-[var(--text-primary)] break-words">
                      {item.category}
                    </span>
                    <StatusBadge
                      tone={
                        item.priority === 'Essential'
                          ? 'accent'
                          : item.priority === 'High'
                            ? 'workhorse'
                            : 'neutral'
                      }
                    >
                      {item.priority}
                    </StatusBadge>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">{item.vendorOrScope}</div>
                  {item.notes && <div className="text-xs text-[var(--text-muted)]">{item.notes}</div>}
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  <div className="text-left md:text-right text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    <div>{share.toFixed(1)}% of cap</div>
                    <div>{formatMoney(perGuest, currency)} / guest</div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label htmlFor={`alloc-${item.id}`} className="text-xs font-mono text-[var(--text-muted)]">
                      {currency}
                    </label>
                    <input
                      id={`alloc-${item.id}`}
                      type="number"
                      min={0}
                      step={25}
                      value={item.allocated}
                      aria-label={`Allocated budget for ${item.category} in ${currency}`}
                      onChange={(e) => handleAmountChange(item.id, e.target.value)}
                      className="input-field w-28 text-right px-2.5 py-1.5 text-sm font-mono font-semibold tabular-nums rounded-lg"
                    />
                  </div>

                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDelete(item.id)}
                    aria-label={`Remove budget line ${item.category}`}
                    className="p-2"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {/* Allocation Share Track */}
              <div className="h-1.5 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                <div
                  className={`h-full ${barColor} rounded-full transition-[width] duration-200`}
                  style={{ width: `${Math.min(100, Math.max(share, 1))}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

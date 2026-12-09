import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { calculateBudgetMetrics, formatMoney } from '../../lib/format';
import { UI_TRANSITION } from '../../lib/motion';
import type { BudgetItem, CurrencyCode } from '../../types/event';
import { Button } from '../ui/primitives';

interface BudgetBreakdownProps {
  items: BudgetItem[];
  totalBudget: number;
  currency: CurrencyCode;
  guests: number;
  onChange: (nextItems: BudgetItem[]) => void;
}

const SEGMENT_COLORS = [
  'bg-[#1D4ED8]',
  'bg-[#0F766E]',
  'bg-[#B45309]',
  'bg-[#334155]',
  'bg-[#0369A1]',
  'bg-[#047857]',
  'bg-[#64748B]',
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

  const handleAmountChange = (id: string, raw: string) => {
    const num = Number(raw);
    if (Number.isNaN(num) || num < 0) return;
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, allocated: Math.round(num * 100) / 100 } : item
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

    const created: BudgetItem = {
      id: `bud-custom-${Date.now()}`,
      category: newCategory.trim(),
      allocated: Math.round(amountNum * 100) / 100,
      vendorOrScope: newScope.trim() || 'Organizer allocation',
      priority: newPriority,
      notes: 'Added in Plan Studio.',
    };

    onChange([...items, created]);
    setNewCategory('');
    setNewAmount('');
    setNewScope('');
    setFormErr(null);
    setShowAdd(false);
  };

  return (
    <section className="panel-card rounded-xl overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Budget Split &amp; Ledger
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs mt-1">
              {metrics.isOverBudget ? (
                <span className="inline-flex items-center gap-1.5 text-[var(--status-error)] font-semibold tabular-nums">
                  <AlertTriangle
                    className="w-3.5 h-3.5 shrink-0"
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden="true"
                  />
                  Over budget by {formatMoney(metrics.overrunAmount, currency)} — trim line items
                  below
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[var(--status-success)] font-medium tabular-nums">
                  <CheckCircle2
                    className="w-3.5 h-3.5 shrink-0"
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden="true"
                  />
                  {metrics.utilizationPct}% allocated · {formatMoney(metrics.remaining, currency)}{' '}
                  unallocated · {formatMoney(metrics.costPerGuest, currency)} per guest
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
            <span>{showAdd ? 'Cancel' : 'Add Line Item'}</span>
          </Button>
        </div>

        {/* Stacked Allocation Bar */}
        <div className="space-y-2.5">
          <div className="h-3 w-full bg-[var(--bg-subtle)] rounded-md overflow-hidden flex">
            {items.map((item, idx) => {
              const denom = Math.max(totalBudget, metrics.totalAllocated, 1);
              const pct = (item.allocated / denom) * 100;
              return (
                <div
                  key={item.id}
                  title={`${item.category}: ${formatMoney(item.allocated, currency)}`}
                  className={`${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]} h-full border-r border-white/40 last:border-r-0`}
                  style={{ width: `${Math.max(pct, 0.5)}%` }}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)]">
            {items.map((item, idx) => {
              const pct = totalBudget > 0 ? Math.round((item.allocated / totalBudget) * 100) : 0;
              return (
                <span key={item.id} className="inline-flex items-center gap-1.5 tabular-nums">
                  <span
                    className={`w-2.5 h-2.5 rounded-xs shrink-0 ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`}
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[160px]">{item.category}</span>
                  <span className="font-mono text-[var(--text-caption)]">{pct}%</span>
                </span>
              );
            })}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {showAdd && (
            <motion.form
              key="budget-add-form"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={UI_TRANSITION}
              onSubmit={handleAdd}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3"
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
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm rounded-md"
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
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm font-mono tabular-nums rounded-md"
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
                    className="input-field w-full px-3 py-1.5 text-base sm:text-sm rounded-md"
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
                    className="input-field w-full px-2.5 py-1.5 text-base sm:text-sm rounded-md"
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

      {/* Mobile stacked budget ledger (<768px) */}
      <div className="md:hidden">
        <ul className="divide-y divide-[var(--border-subtle)]">
          {items.map((item) => {
            const share =
              totalBudget > 0 ? Math.round((item.allocated / totalBudget) * 1000) / 10 : 0;
            const perGuest = guests > 0 ? item.allocated / guests : 0;
            return (
              <li key={item.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--text-primary)] break-words">
                      {item.category}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">
                      {item.vendorOrScope}
                    </div>
                    {item.notes && (
                      <div className="text-xs text-[var(--text-caption)] mt-0.5">{item.notes}</div>
                    )}
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDelete(item.id)}
                    aria-label={`Remove budget line ${item.category}`}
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

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`mob-alloc-${item.id}`}
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {currency}
                    </label>
                    <input
                      id={`mob-alloc-${item.id}`}
                      type="number"
                      min={0}
                      step={25}
                      value={item.allocated}
                      onChange={(e) => handleAmountChange(item.id, e.target.value)}
                      className="input-field w-28 text-right px-2.5 py-1.5 text-base font-mono font-semibold tabular-nums rounded-md"
                    />
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    {item.priority} · {share.toFixed(1)}% · {formatMoney(perGuest, currency)}/guest
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="border-t-2 border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          <span className="text-[var(--text-primary)]">
            Total (Cap: {formatMoney(totalBudget, currency)})
          </span>
          <span
            className={`font-mono tabular-nums ${
              metrics.isOverBudget ? 'text-[var(--status-error)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {formatMoney(metrics.totalAllocated, currency)} ({metrics.utilizationPct.toFixed(1)}%)
          </span>
        </div>
      </div>

      {/* Desktop ledger table (>=768px) */}
      <div
        tabIndex={0}
        role="region"
        aria-label="Budget allocation ledger"
        className="scroll-region hidden md:block overflow-x-auto"
      >
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="table-head">
              <th className="py-3 px-4">Category &amp; Scope</th>
              <th className="py-3 px-4 w-28">Priority</th>
              <th className="py-3 px-4 w-40 text-right">Allocation ({currency})</th>
              <th className="py-3 px-4 w-24 text-right">Share</th>
              <th className="py-3 px-4 w-28 text-right">Per Guest</th>
              <th className="py-3 px-4 w-12 text-right">
                <span className="sr-only">Delete</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
            {items.map((item) => {
              const share =
                totalBudget > 0 ? Math.round((item.allocated / totalBudget) * 1000) / 10 : 0;
              const perGuest = guests > 0 ? item.allocated / guests : 0;
              return (
                <tr key={item.id} className="table-row">
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-semibold text-[var(--text-primary)] break-words">
                      {item.category}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">
                      {item.vendorOrScope}
                    </div>
                    {item.notes && (
                      <div className="text-xs text-[var(--text-caption)] mt-0.5">{item.notes}</div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 align-top text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">
                    {item.priority}
                  </td>
                  <td className="py-3.5 px-4 align-top text-right">
                    <label htmlFor={`alloc-${item.id}`} className="sr-only">
                      Allocation for {item.category}
                    </label>
                    <input
                      id={`alloc-${item.id}`}
                      type="number"
                      min={0}
                      step={25}
                      value={item.allocated}
                      onChange={(e) => handleAmountChange(item.id, e.target.value)}
                      className="input-field w-28 text-right px-2.5 py-1 text-sm font-mono font-semibold tabular-nums rounded-md"
                    />
                  </td>
                  <td className="py-3.5 px-4 align-top text-right font-mono text-xs tabular-nums text-[var(--text-muted)]">
                    {share.toFixed(1)}%
                  </td>
                  <td className="py-3.5 px-4 align-top text-right font-mono text-xs tabular-nums text-[var(--text-muted)]">
                    {formatMoney(perGuest, currency)}
                  </td>
                  <td className="py-3.5 px-4 align-top text-right">
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Remove budget line ${item.category}`}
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
          <tfoot>
            <tr className="border-t-2 border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-semibold text-sm">
              <td className="py-3.5 px-4 text-[var(--text-primary)]" colSpan={2}>
                Total Allocated (Cap: {formatMoney(totalBudget, currency)})
              </td>
              <td
                className={`py-3.5 px-4 text-right font-mono tabular-nums ${
                  metrics.isOverBudget ? 'text-[var(--status-error)]' : 'text-[var(--text-primary)]'
                }`}
              >
                {formatMoney(metrics.totalAllocated, currency)}
              </td>
              <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                {metrics.utilizationPct.toFixed(1)}%
              </td>
              <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                {formatMoney(metrics.costPerGuest, currency)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

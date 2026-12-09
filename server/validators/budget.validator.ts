import type { BudgetItem } from '../../src/types/event';

export interface BudgetValidationResult {
  valid: boolean;
  totalAllocated: number;
  remaining: number;
  overrunAmount: number;
  issues: string[];
}

const ROUNDING_EPSILON = 0.01;

export function validateBudget(items: BudgetItem[], totalBudget: number): BudgetValidationResult {
  const issues: string[] = [];

  if (!Array.isArray(items) || items.length === 0) {
    return {
      valid: false,
      totalAllocated: 0,
      remaining: totalBudget,
      overrunAmount: 0,
      issues: ['Budget breakdown has no line items.'],
    };
  }

  let totalAllocated = 0;
  let contingencyAllocated = 0;
  let hasContingency = false;

  for (const item of items) {
    if (!item.category || !item.category.trim()) {
      issues.push('Found a budget line item with a missing category name.');
    }
    if (
      typeof item.allocated !== 'number' ||
      !Number.isFinite(item.allocated) ||
      item.allocated < 0
    ) {
      issues.push(
        `Category "${item.category || 'Unnamed'}" has an invalid negative or non-numeric amount.`
      );
      continue;
    }
    if (item.allocated === 0) {
      issues.push(
        `Category "${item.category}" has a zero allocation; remove or assign realistic funds.`
      );
    }

    if (typeof item.percentage === 'number') {
      if (!Number.isFinite(item.percentage) || item.percentage < 0 || item.percentage > 100) {
        issues.push(
          `Category "${item.category}" has an invalid percentage (${item.percentage}%).`
        );
      } else if (totalBudget > 0) {
        const expectedPct = (item.allocated / totalBudget) * 100;
        if (Math.abs(item.percentage - expectedPct) > 2.5) {
          issues.push(
            `Category "${item.category}" reports ${item.percentage.toFixed(1)}%, which mismatches its allocation share (${expectedPct.toFixed(1)}%).`
          );
        }
      }
    }

    totalAllocated += item.allocated;

    if (/contingency|buffer|reserve|emergency/i.test(item.category || '')) {
      hasContingency = true;
      contingencyAllocated += item.allocated;
    }
  }

  totalAllocated = Math.round(totalAllocated * 100) / 100;
  const rawRemaining = totalBudget - totalAllocated;
  const remaining = Math.abs(rawRemaining) <= ROUNDING_EPSILON ? 0 : Math.round(rawRemaining * 100) / 100;
  const overrunAmount = remaining < -ROUNDING_EPSILON ? Math.abs(remaining) : 0;

  if (overrunAmount > 0) {
    issues.push(
      `Total allocated (${totalAllocated}) exceeds the event budget (${totalBudget}) by ${overrunAmount}.`
    );
  }

  if (totalBudget > 0 && remaining > totalBudget * 0.2 + ROUNDING_EPSILON) {
    issues.push(
      `More than 20% of the budget (${remaining}) is left unallocated; assign funds or add an explicit contingency reserve.`
    );
  }

  if (!hasContingency && totalBudget >= 300) {
    issues.push('No contingency or emergency reserve category found (recommended 5%–10% buffer).');
  } else if (hasContingency && totalBudget >= 300 && contingencyAllocated <= 0) {
    issues.push('Contingency reserve category must have a positive allocation.');
  }

  return {
    valid: issues.length === 0,
    totalAllocated,
    remaining,
    overrunAmount,
    issues,
  };
}

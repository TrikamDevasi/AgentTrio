import type { ChecklistItem } from '../../src/types/event';

export interface ChecklistValidationResult {
  valid: boolean;
  issues: string[];
}

export function validateChecklist(items: ChecklistItem[]): ChecklistValidationResult {
  const issues: string[] = [];

  if (!Array.isArray(items) || items.length === 0) {
    return {
      valid: false,
      issues: ['Checklist contains no operational tasks.'],
    };
  }

  if (items.length < 6) {
    issues.push(
      `Checklist only has ${items.length} tasks; at least 6 actionable items are required across pre-event and day-of operations.`
    );
  }

  const seen = new Set<string>();
  let hasSafetyOrContingency = false;
  let hasDayOfTask = false;
  let hasPreEventTask = false;

  for (const item of items) {
    const normalized = (item.task || '').trim().toLowerCase();
    if (!normalized) {
      issues.push('Checklist contains a task with an empty description.');
      continue;
    }
    if (seen.has(normalized)) {
      issues.push(`Duplicate checklist task detected: "${item.task}".`);
    }
    seen.add(normalized);

    if (!item.owner || !item.owner.trim()) {
      issues.push(`Checklist task "${item.task}" has no assigned owner.`);
    }

    if (typeof item.completed !== 'boolean') {
      issues.push(`Checklist task "${item.task}" has an invalid completion state.`);
    }

    if (
      item.category === 'Safety & Contingency' ||
      /backup|contingency|first aid|emergency|rain|power|safety/i.test(item.task)
    ) {
      hasSafetyOrContingency = true;
    }

    if (/day-of|event day|t-0|onsite|on-site/i.test(item.dueWindow || '')) {
      hasDayOfTask = true;
    } else if (/t-|week|day|before|prior/i.test(item.dueWindow || '')) {
      hasPreEventTask = true;
    }
  }

  if (!hasSafetyOrContingency) {
    issues.push('Checklist is missing a safety or contingency readiness task.');
  }
  if (!hasDayOfTask) {
    issues.push('Checklist has no Day-of execution tasks.');
  }
  if (!hasPreEventTask) {
    issues.push('Checklist has no pre-event preparation tasks.');
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

import type { EventPlanResult, ValidatorSummary } from '../types/event';
import { calculateBudgetMetrics, detectScheduleClashes, parseTimeMinutes } from './format';

export function isValidEventPlanResult(value: unknown): value is EventPlanResult {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<EventPlanResult>;

  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return false;
  if (typeof candidate.createdAt !== 'string' || !candidate.createdAt.trim()) return false;
  if (candidate.source !== 'ai-live' && candidate.source !== 'sample') return false;

  if (!candidate.input || typeof candidate.input !== 'object') return false;
  if (typeof candidate.input.title !== 'string' || !candidate.input.title.trim()) return false;
  if (typeof candidate.input.date !== 'string') return false;
  if (typeof candidate.input.budget !== 'number' || !Number.isFinite(candidate.input.budget)) {
    return false;
  }
  if (typeof candidate.input.guests !== 'number' || !Number.isFinite(candidate.input.guests)) {
    return false;
  }

  if (!candidate.mastermind || typeof candidate.mastermind !== 'object') return false;
  if (!Array.isArray(candidate.schedule)) return false;
  if (!Array.isArray(candidate.budget)) return false;
  if (!Array.isArray(candidate.checklist)) return false;
  if (!candidate.riskReport || typeof candidate.riskReport !== 'object') return false;
  if (typeof candidate.riskReport.verdict !== 'string') return false;
  if (!Array.isArray(candidate.riskReport.findings)) return false;

  return true;
}

/**
 * Re-runs client-side deterministic validation checks on an edited plan so
 * manual changes never falsely inherit prior AI approval.
 */
export function revalidateEditedPlan(plan: EventPlanResult): EventPlanResult {
  const budgetMetrics = calculateBudgetMetrics(plan.budget, plan.input.budget, plan.input.guests);
  const budgetIssues: string[] = [];

  if (plan.budget.length === 0) {
    budgetIssues.push('Budget breakdown has no line items.');
  }
  if (budgetMetrics.isOverBudget) {
    budgetIssues.push(
      `Total allocated (${budgetMetrics.totalAllocated}) exceeds budget (${plan.input.budget}) by ${budgetMetrics.overrunAmount}.`
    );
  }
  const hasContingency = plan.budget.some((b) =>
    /contingency|buffer|reserve|emergency/i.test(b.category)
  );
  if (!hasContingency && plan.input.budget >= 300) {
    budgetIssues.push('No contingency or emergency reserve category found.');
  }

  const clashes = detectScheduleClashes(plan.schedule);
  const scheduleIssues: string[] = clashes.map((c) => c.message);
  if (plan.schedule.length === 0) {
    scheduleIssues.push('Event schedule contains no time blocks.');
  }
  for (const item of plan.schedule) {
    const s = parseTimeMinutes(item.startTime);
    const e = parseTimeMinutes(item.endTime);
    if (s === null || e === null || e <= s) {
      scheduleIssues.push(`Session "${item.title}" has an invalid time range.`);
    }
  }

  const checklistIssues: string[] = [];
  if (plan.checklist.length === 0) {
    checklistIssues.push('Checklist contains no operational tasks.');
  }

  const validation: ValidatorSummary = {
    budgetValid: budgetIssues.length === 0,
    totalAllocated: budgetMetrics.totalAllocated,
    budgetRemaining: budgetMetrics.remaining,
    budgetIssues,
    scheduleValid: scheduleIssues.length === 0,
    scheduleIssues,
    checklistValid: checklistIssues.length === 0,
    checklistIssues,
  };

  return {
    ...plan,
    editedSinceAudit: true,
    validation,
  };
}

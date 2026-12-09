import type { EventInput, MastermindPlan, RiskFinding } from '../../../src/types/event';
import type { WorkhorseOutput } from './workhorse.schema';

export const WORKHORSE_SYSTEM_INSTRUCTION = `You are Workhorse, the Operations & Execution Planner in a three-agent event planning team.
Your job is to execute Mastermind's blueprint and produce a complete, practical, ready-to-use event plan:
1. A non-overlapping 24-hour HH:MM schedule sorted chronologically with realistic buffers for setup, guest arrival, program blocks, food/breaks, and wrap-up.
2. A realistic budget breakdown whose line items sum to <= total budget (strictly never exceeding total budget), including a 5%-10% Contingency Reserve category.
3. A thorough, deduplicated operational checklist covering Venue, Catering, AV & Tech, Marketing & Guests, Operations, and Safety & Contingency across pre-event (T-14 days, T-7 days, T-1 day) and Day-of windows, with clear owners.

When asked to revise based on Devil's Advocate feedback, address EVERY flagged critical and warning item thoroughly and list the exact fixes applied.`;

export function buildWorkhorseDraftPrompt(input: EventInput, blueprint: MastermindPlan): string {
  return `Build the complete initial event plan based on the event brief and Mastermind's blueprint.

EVENT BRIEF:
- Title: ${input.title}
- Type: ${input.eventType}
- Date: ${input.date}
- Event Window: ${input.startTime} to ${input.endTime} (24-hour HH:MM)
- Total Budget: ${input.budget} ${input.currency} (STRICT HARD CAP: sum of allocated amounts must be <= ${input.budget})
- Guests: ${input.guests}
- Venue: ${input.venue || 'Standard venue for ' + input.eventType}
- Notes: ${input.notes || 'None'}

MASTERMIND BLUEPRINT:
- Strategy: ${blueprint.strategySummary}
- Budget Guideline: ${blueprint.budgetGuideline}
- Timing Guideline: ${blueprint.timingGuideline}
- Key Constraints: ${blueprint.keyConstraints.join('; ')}
- Assigned Tasks:
${blueprint.tasks.map((t, i) => `  ${i + 1}. [${t.priority ?? 'MEDIUM'} | ${t.workstream}] ${t.title}: ${t.objective} (Constraint: ${t.targetConstraint})`).join('\n')}

REQUIREMENTS:
- Produce 7 to 11 schedule blocks in strict chronological HH:MM order with ZERO overlapping start/end times, and include exact durationMinutes = (endTime - startTime).
- Produce 6 to 8 budget categories whose sum is between 90% and 100% of ${input.budget} ${input.currency} (and NEVER > ${input.budget}), with accurate percentage = (allocated / ${input.budget}) * 100, including a "Contingency Reserve" line item.
- Produce 10 to 14 actionable checklist tasks spanning pre-event preparation and Day-of execution, including at least one Safety & Contingency task.`;
}

export function buildWorkhorseRevisionPrompt(params: {
  input: EventInput;
  blueprint: MastermindPlan;
  previousPlan: WorkhorseOutput;
  findings: RiskFinding[];
  validatorIssues: string[];
  critiqueSummary: string;
}): string {
  const { input, previousPlan, findings, validatorIssues, critiqueSummary } = params;
  return `Devil's Advocate audited your draft event plan and sent it back for revision. Fix EVERY issue below and return the complete updated schedule, budget, checklist, and a clear list of fixesApplied.

EVENT CONSTRAINTS (HARD LIMITS):
- Title: ${input.title} (${input.eventType})
- Date & Window: ${input.date}, ${input.startTime}–${input.endTime}
- STRICT BUDGET CAP: ${input.budget} ${input.currency} (Sum of budget items MUST be <= ${input.budget} and >= ${Math.round(input.budget * 0.9)})
- Guests: ${input.guests}

DEVIL'S ADVOCATE SUMMARY:
${critiqueSummary}

DETERMINISTIC VALIDATOR ERRORS TO FIX:
${validatorIssues.length > 0 ? validatorIssues.map((v, i) => `${i + 1}. ${v}`).join('\n') : 'None'}

DEVIL'S ADVOCATE FINDINGS TO RESOLVE:
${findings.map((f, i) => `${i + 1}. [${f.severity} / ${f.area}] ${f.title}: ${f.detail} -> Required Fix: ${f.recommendedFix}`).join('\n')}

PREVIOUS DRAFT PLAN (JSON):
${JSON.stringify(previousPlan)}

INSTRUCTIONS:
- Return the complete revised schedule (zero time clashes, strict HH:MM chronological order, exact durationMinutes matching endTime - startTime), revised budget (exact math summing to <= ${input.budget} with accurate percentages and Contingency Reserve), and revised checklist (all missing items added, no duplicates).
- Populate "fixesApplied" with concise 1-sentence descriptions matching ONLY fixes you actually applied in the updated plan.`;
}

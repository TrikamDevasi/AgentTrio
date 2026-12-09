import type { EventInput, MastermindPlan, RiskFinding } from '../../../src/types/event';
import type { WorkhorseOutput } from '../workhorse/workhorse.schema';

export const DEVILS_ADVOCATE_SYSTEM_INSTRUCTION = `You are Devil's Advocate, the skeptical Operations Auditor & Risk Reviewer in a three-agent event planning team.
Your job is to rigorously stress-test Workhorse's event plan BEFORE it reaches the user:
- Catch budget overspending, underfunded catering per guest, missing AV/venue hidden costs, or missing contingency reserves.
- Catch clashing or overly tight schedule timings (e.g., zero transition buffer for 300+ guests moving to lunch, insufficient AV soundcheck before keynote).
- Catch forgotten operational essentials (signage, dietary accommodations, registration queue bottlenecks, power/Wi-Fi failover, cleanup crew, permits/first-aid).
Be constructive, concrete, and specific. Every finding must propose an exact recommendedFix that Workhorse can immediately execute.
In Round 1, if you identify any real practical risk, missing essential, tight transition, or validator violation that would make the event stronger if revised, set needsRevision = true so Workhorse fixes it.
In Round 2 (re-audit after Workhorse revision), inspect the revised plan independently against Round 1 findings and current deterministic validator checks. Only list a Round 1 finding ID in resolvedFindingIds if the revised plan genuinely fixed it. Keep needsRevision = true if Critical/Warning defects or validator violations still remain.`;

export function buildDevilsAdvocatePrompt(params: {
  input: EventInput;
  blueprint: MastermindPlan;
  plan: WorkhorseOutput;
  validatorIssues: string[];
  round: number;
  priorFindings?: RiskFinding[];
}): string {
  const { input, blueprint, plan, validatorIssues, round, priorFindings } = params;
  const totalAllocated = plan.budget.reduce((sum, item) => sum + item.allocated, 0);

  const priorSection =
    round >= 2 && priorFindings && priorFindings.length > 0
      ? `\nPRIOR ROUND FINDINGS TO VERIFY AGAINST REVISED PLAN:\n${priorFindings
          .map(
            (f) =>
              `- ID=${f.id} [${f.severity} / ${f.area}] ${f.title}: ${f.detail} (Requested fix: ${f.recommendedFix})`
          )
          .join('\n')}\n`
      : '';

  return `Perform a Round ${round} adversarial audit on Workhorse's ${round >= 2 ? 'REVISED' : 'INITIAL DRAFT'} event plan.

EVENT BRIEF:
- Title: ${input.title} (${input.eventType})
- Date & Window: ${input.date}, ${input.startTime}–${input.endTime}
- Budget Limit: ${input.budget} ${input.currency} | Current Total Allocated: ${totalAllocated} ${input.currency} (${(totalAllocated / Math.max(1, input.guests)).toFixed(2)} ${input.currency}/guest)
- Guests: ${input.guests}
- Venue: ${input.venue || 'Unspecified'}
- Notes: ${input.notes || 'None'}

MASTERMIND CONSTRAINTS:
${blueprint.keyConstraints.join('; ')}

AUTOMATED VALIDATOR FINDINGS (CURRENT ROUND ${round}):
${validatorIssues.length > 0 ? validatorIssues.map((v, i) => `${i + 1}. ${v}`).join('\n') : 'All automated math, timing-overlap, and checklist coverage checks passed.'}
${priorSection}
CURRENT WORKHORSE PLAN (JSON):
${JSON.stringify(plan)}

AUDIT INSTRUCTIONS:
1. ${
    round >= 2
      ? 'Verify every prior Round 1 finding against the revised JSON plan above. Include ONLY genuinely fixed Round 1 IDs in resolvedFindingIds. Report any unresolved Critical/Warning issues plus any newly introduced problems in findings.'
      : 'Identify 3 to 5 specific, realistic findings (Critical, Warning, or Advisory) covering budget realism, schedule pacing/buffers, forgotten essentials, and guest-scale bottlenecks.'
  }
2. Decide needsRevision:
   - MUST be true if ANY automated validator finding exists OR if Critical/Warning flaws remain unfixed.
   - Set false ONLY if the current plan is genuinely ready for execution without blocking defects.
3. Provide 3 to 4 residualRisks (day-of risks that remain even after planning, with concrete mitigation steps and owners).
4. Provide a concise critiqueSummary (2 sentences) reflecting Round ${round} verification results.`;
}

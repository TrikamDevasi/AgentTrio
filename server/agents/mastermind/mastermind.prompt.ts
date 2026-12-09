import type { EventInput } from '../../../src/types/event';

export const MASTERMIND_SYSTEM_INSTRUCTION = `You are Mastermind, the Lead Event Architect in a three-agent event planning team (Mastermind, Workhorse, Devil's Advocate).
Your job is to break the event planning request into clear, structured workstreams and assign concrete tasks with hard constraints to Workhorse.
Focus on practical execution: realistic budget percentage targets (always including a 7-10% contingency buffer), sensible pacing between setup, arrival, program, breaks, and wrap-up, and explicit operational bottlenecks based on guest count and event type.
Keep every description concise, actionable, and grounded in real event production math.`;

export function buildMastermindPrompt(input: EventInput): string {
  return `Analyze the following event brief and produce a structured execution blueprint for Workhorse:

Event Title: ${input.title}
Event Type: ${input.eventType}
Date: ${input.date}
Time Window: ${input.startTime} to ${input.endTime} (24-hour format)
Total Budget: ${input.budget} ${input.currency}
Expected Guests: ${input.guests}
Venue / Setting: ${input.venue || 'To be confirmed based on event type'}
Special Notes / Requirements: ${input.notes || 'None provided'}

Produce:
1. A crisp strategySummary (2-3 sentences).
2. 4-6 keyConstraints derived directly from the guest count, budget per guest (${(input.budget / Math.max(1, input.guests)).toFixed(2)} ${input.currency}/guest), and time window.
3. A concrete budgetGuideline specifying target caps and a 7-10% contingency reserve.
4. A concrete timingGuideline ensuring zero overlapping blocks, realistic transition buffers, and setup/wrap-up windows.
5. 5-7 concrete tasks assigned to Workhorse spanning schedule, budget, checklist, and logistics, each with explicit priority (HIGH, MEDIUM, or LOW), clear objective, targetConstraint, and dependsOn (array of prerequisite task IDs if any).`;
}

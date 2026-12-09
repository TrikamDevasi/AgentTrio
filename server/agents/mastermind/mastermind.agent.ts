import { ThinkingLevel } from '@google/genai';
import type { EventInput, MastermindPlan, TaskPriority } from '../../../src/types/event';
import { generateStructuredJson } from '../../utils/gemini';
import { buildMastermindPrompt, MASTERMIND_SYSTEM_INSTRUCTION } from './mastermind.prompt';
import { mastermindResponseSchema } from './mastermind.schema';

const VALID_WORKSTREAMS = new Set(['schedule', 'budget', 'checklist', 'logistics']);
const VALID_PRIORITIES = new Set<TaskPriority>(['HIGH', 'MEDIUM', 'LOW']);

export function validateAndNormalizeMastermindPlan(raw: MastermindPlan): MastermindPlan {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Mastermind returned an empty or non-object response.');
  }

  const strategySummary = typeof raw.strategySummary === 'string' ? raw.strategySummary.trim() : '';
  const budgetGuideline = typeof raw.budgetGuideline === 'string' ? raw.budgetGuideline.trim() : '';
  const timingGuideline = typeof raw.timingGuideline === 'string' ? raw.timingGuideline.trim() : '';
  const keyConstraints = Array.isArray(raw.keyConstraints)
    ? raw.keyConstraints.map((c) => String(c).trim()).filter(Boolean)
    : [];

  if (!strategySummary || keyConstraints.length === 0) {
    throw new Error('Mastermind failed to produce a strategy summary and operational constraints.');
  }

  if (!Array.isArray(raw.tasks) || raw.tasks.length === 0) {
    throw new Error('Mastermind returned an empty task breakdown; Workhorse cannot proceed.');
  }

  const tasks = raw.tasks.map((task, idx) => {
    const title = typeof task.title === 'string' ? task.title.trim() : '';
    const objective = typeof task.objective === 'string' ? task.objective.trim() : '';
    const targetConstraint =
      typeof task.targetConstraint === 'string' ? task.targetConstraint.trim() : '';

    if (!title || !objective) {
      throw new Error(`Mastermind task at index ${idx} is malformed (missing title or objective).`);
    }

    const workstream = VALID_WORKSTREAMS.has(task.workstream) ? task.workstream : 'logistics';
    const priority: TaskPriority = VALID_PRIORITIES.has(task.priority as TaskPriority)
      ? (task.priority as TaskPriority)
      : 'MEDIUM';

    const dependsOn = Array.isArray(task.dependsOn)
      ? task.dependsOn.map((d) => String(d).trim()).filter(Boolean)
      : undefined;

    return {
      id: task.id?.trim() || `mm-task-${idx + 1}`,
      title,
      workstream,
      assignedTo: 'Workhorse' as const,
      priority,
      objective,
      targetConstraint: targetConstraint || 'Align with primary event brief constraints.',
      ...(dependsOn && dependsOn.length > 0 ? { dependsOn } : {}),
    };
  });

  return {
    strategySummary,
    keyConstraints,
    budgetGuideline: budgetGuideline || 'Keep total allocation within budget with 5%–10% contingency reserve.',
    timingGuideline: timingGuideline || 'Prevent overlapping blocks and include setup/wrap-up buffers.',
    tasks,
  };
}

export async function runMastermindAgent(
  input: EventInput,
  signal?: AbortSignal
): Promise<MastermindPlan> {
  const result = await generateStructuredJson<MastermindPlan>({
    systemInstruction: MASTERMIND_SYSTEM_INSTRUCTION,
    contents: buildMastermindPrompt(input),
    responseSchema: mastermindResponseSchema,
    thinkingLevel: ThinkingLevel.LOW,
    signal,
  });

  return validateAndNormalizeMastermindPlan(result);
}

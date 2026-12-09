import { ThinkingLevel } from '@google/genai';
import type { EventInput, MastermindPlan, RiskFinding } from '../../../src/types/event';
import { generateStructuredJson } from '../../utils/gemini';
import { parseTimeToMinutes } from '../../validators/schedule.validator';
import {
  buildWorkhorseDraftPrompt,
  buildWorkhorseRevisionPrompt,
  WORKHORSE_SYSTEM_INSTRUCTION,
} from './workhorse.prompt';
import { type WorkhorseOutput, workhorseResponseSchema } from './workhorse.schema';

export function normalizeWorkhorseOutput(raw: WorkhorseOutput, totalBudget: number): WorkhorseOutput {
  return {
    schedule: (raw.schedule || []).map((item, idx) => {
      const startMin = parseTimeToMinutes(item.startTime);
      const endMin = parseTimeToMinutes(item.endTime);
      const computedDuration =
        startMin !== null && endMin !== null && endMin > startMin ? endMin - startMin : undefined;
      const durationMinutes =
        typeof item.durationMinutes === 'number' && Number.isFinite(item.durationMinutes)
          ? Math.round(item.durationMinutes)
          : computedDuration;

      return {
        ...item,
        id: item.id || `sch-${idx + 1}`,
        ...(durationMinutes !== undefined ? { durationMinutes } : {}),
      };
    }),
    budget: (raw.budget || []).map((item, idx) => {
      const allocated = Math.round((Number(item.allocated) || 0) * 100) / 100;
      const percentage =
        typeof item.percentage === 'number' && Number.isFinite(item.percentage)
          ? Math.round(item.percentage * 10) / 10
          : totalBudget > 0
            ? Math.round((allocated / totalBudget) * 1000) / 10
            : 0;

      return {
        ...item,
        id: item.id || `bud-${idx + 1}`,
        allocated,
        percentage,
      };
    }),
    checklist: (raw.checklist || []).map((item, idx) => ({
      ...item,
      id: item.id || `chk-${idx + 1}`,
      completed: false,
    })),
    fixesApplied: Array.isArray(raw.fixesApplied) ? raw.fixesApplied : [],
  };
}

export async function runWorkhorseDraft(
  input: EventInput,
  blueprint: MastermindPlan,
  signal?: AbortSignal
): Promise<WorkhorseOutput> {
  const raw = await generateStructuredJson<WorkhorseOutput>({
    systemInstruction: WORKHORSE_SYSTEM_INSTRUCTION,
    contents: buildWorkhorseDraftPrompt(input, blueprint),
    responseSchema: workhorseResponseSchema,
    thinkingLevel: ThinkingLevel.LOW,
    signal,
  });

  return normalizeWorkhorseOutput(raw, input.budget);
}

export async function runWorkhorseRevision(params: {
  input: EventInput;
  blueprint: MastermindPlan;
  previousPlan: WorkhorseOutput;
  findings: RiskFinding[];
  validatorIssues: string[];
  critiqueSummary: string;
  signal?: AbortSignal;
}): Promise<WorkhorseOutput> {
  const raw = await generateStructuredJson<WorkhorseOutput>({
    systemInstruction: WORKHORSE_SYSTEM_INSTRUCTION,
    contents: buildWorkhorseRevisionPrompt(params),
    responseSchema: workhorseResponseSchema,
    thinkingLevel: ThinkingLevel.LOW,
    signal: params.signal,
  });

  return normalizeWorkhorseOutput(raw, params.input.budget);
}

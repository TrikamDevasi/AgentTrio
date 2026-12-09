import { ThinkingLevel } from '@google/genai';
import type { EventInput, MastermindPlan, RiskFinding } from '../../../src/types/event';
import { generateStructuredJson } from '../../utils/gemini';
import type { WorkhorseOutput } from '../workhorse/workhorse.schema';
import {
  buildDevilsAdvocatePrompt,
  DEVILS_ADVOCATE_SYSTEM_INSTRUCTION,
} from './devils-advocate.prompt';
import { type DevilsAdvocateOutput, devilsAdvocateResponseSchema } from './devils-advocate.schema';

export async function runDevilsAdvocateAgent(params: {
  input: EventInput;
  blueprint: MastermindPlan;
  plan: WorkhorseOutput;
  validatorIssues: string[];
  round: number;
  priorFindings?: RiskFinding[];
  signal?: AbortSignal;
}): Promise<DevilsAdvocateOutput> {
  const raw = await generateStructuredJson<DevilsAdvocateOutput>({
    systemInstruction: DEVILS_ADVOCATE_SYSTEM_INSTRUCTION,
    contents: buildDevilsAdvocatePrompt(params),
    responseSchema: devilsAdvocateResponseSchema,
    thinkingLevel: ThinkingLevel.LOW,
    signal: params.signal,
  });

  return {
    ...raw,
    resolvedFindingIds: Array.isArray(raw.resolvedFindingIds) ? raw.resolvedFindingIds : [],
    findings: (raw.findings || []).map((f, idx) => ({
      ...f,
      id: f.id || `da-find-${params.round}-${idx + 1}`,
    })),
    residualRisks: (raw.residualRisks || []).map((r, idx) => ({
      ...r,
      id: r.id || `da-res-${idx + 1}`,
    })),
  };
}

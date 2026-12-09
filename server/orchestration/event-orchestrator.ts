import crypto from 'node:crypto';
import type {
  AgentActivityEntry,
  AgentRole,
  AgentStatus,
  AuditVerdict,
  EventInput,
  EventPlanResult,
  MastermindPlan,
  PipelineStage,
  RevisionRecord,
  RiskFinding,
  StreamEvent,
  ValidatorSummary,
} from '../../src/types/event';
import { runDevilsAdvocateAgent } from '../agents/devils-advocate/devils-advocate.agent';
import type { DevilsAdvocateOutput } from '../agents/devils-advocate/devils-advocate.schema';
import { runMastermindAgent } from '../agents/mastermind/mastermind.agent';
import { runWorkhorseDraft, runWorkhorseRevision } from '../agents/workhorse/workhorse.agent';
import type { WorkhorseOutput } from '../agents/workhorse/workhorse.schema';
import { throwIfAborted } from '../utils/gemini';
import { logger } from '../utils/logger';
import { validateBudget } from '../validators/budget.validator';
import { validateChecklist } from '../validators/checklist.validator';
import { validateSchedule } from '../validators/schedule.validator';

export const MAX_REVISION_ROUNDS = 1;

export interface OrchestratorDeps {
  runMastermind?: (input: EventInput, signal?: AbortSignal) => Promise<MastermindPlan>;
  runWorkhorseDraft?: (
    input: EventInput,
    blueprint: MastermindPlan,
    signal?: AbortSignal
  ) => Promise<WorkhorseOutput>;
  runWorkhorseRevision?: (params: {
    input: EventInput;
    blueprint: MastermindPlan;
    previousPlan: WorkhorseOutput;
    findings: RiskFinding[];
    validatorIssues: string[];
    critiqueSummary: string;
    signal?: AbortSignal;
  }) => Promise<WorkhorseOutput>;
  runDevilsAdvocate?: (params: {
    input: EventInput;
    blueprint: MastermindPlan;
    plan: WorkhorseOutput;
    validatorIssues: string[];
    round: number;
    priorFindings?: RiskFinding[];
    signal?: AbortSignal;
  }) => Promise<DevilsAdvocateOutput>;
}

export interface OrchestrateOptions {
  signal?: AbortSignal;
  deps?: OrchestratorDeps;
}

function buildValidatorSummary(plan: WorkhorseOutput, input: EventInput): ValidatorSummary {
  const budgetCheck = validateBudget(plan.budget, input.budget);
  const scheduleCheck = validateSchedule(plan.schedule, input.startTime, input.endTime, {
    guests: input.guests,
    eventType: input.eventType,
  });
  const checklistCheck = validateChecklist(plan.checklist);

  return {
    budgetValid: budgetCheck.valid,
    totalAllocated: budgetCheck.totalAllocated,
    budgetRemaining: budgetCheck.remaining,
    budgetIssues: budgetCheck.issues,
    scheduleValid: scheduleCheck.valid,
    scheduleIssues: scheduleCheck.issues,
    checklistValid: checklistCheck.valid,
    checklistIssues: checklistCheck.issues,
  };
}

function collectAllValidatorIssues(summary: ValidatorSummary): string[] {
  return [...summary.budgetIssues, ...summary.scheduleIssues, ...summary.checklistIssues];
}

export function buildFindingFingerprint(area: string, title: string): string {
  const normalizedTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${area.toLowerCase()}::${normalizedTitle}`;
}

function isAreaFailingDeterministicCheck(
  area: RiskFinding['area'],
  validation: ValidatorSummary
): boolean {
  if (area === 'Budget') return !validation.budgetValid;
  if (area === 'Schedule') return !validation.scheduleValid;
  if (area === 'Checklist') return !validation.checklistValid;
  return false;
}

export async function orchestrateEventPlan(
  input: EventInput,
  onEvent?: (event: StreamEvent) => void,
  options: OrchestrateOptions = {}
): Promise<EventPlanResult> {
  const { signal, deps = {} } = options;
  const invokeMastermind = deps.runMastermind ?? runMastermindAgent;
  const invokeWorkhorseDraft = deps.runWorkhorseDraft ?? runWorkhorseDraft;
  const invokeWorkhorseRevision = deps.runWorkhorseRevision ?? runWorkhorseRevision;
  const invokeDevilsAdvocate = deps.runDevilsAdvocate ?? runDevilsAdvocateAgent;

  const activityLog: AgentActivityEntry[] = [];
  const emit = (event: StreamEvent) => {
    onEvent?.(event);
  };

  const pushActivity = (
    agent: AgentRole,
    round: number,
    action: string,
    summary: string,
    outcome: AgentActivityEntry['outcome']
  ) => {
    const entry: AgentActivityEntry = {
      id: `act-${activityLog.length + 1}-${Date.now()}`,
      timestamp: new Date().toISOString(),
      agent,
      round,
      action,
      summary,
      outcome,
    };
    activityLog.push(entry);
    emit({ type: 'activity', entry });
  };

  const setStage = (stage: PipelineStage, agentStatuses: Record<AgentRole, AgentStatus>) => {
    emit({ type: 'stage', stage, agentStatuses });
  };

  // Stage 1: Mastermind decomposes brief & assigns tasks
  throwIfAborted(signal);
  logger.info('Orchestrator', `Starting Agent Trio run for "${input.title}" (${input.eventType})`);
  setStage('mastermind', {
    mastermind: 'working',
    workhorse: 'idle',
    'devils-advocate': 'idle',
  });
  pushActivity(
    'mastermind',
    1,
    'Analyzing event brief',
    `Evaluating ${input.eventType} for ${input.guests} guests on ${input.date} with a ${input.budget} ${input.currency} cap.`,
    'info'
  );

  const mastermindPlan = await invokeMastermind(input, signal);
  throwIfAborted(signal);
  emit({ type: 'mastermind', data: mastermindPlan });
  pushActivity(
    'mastermind',
    1,
    'Blueprint assigned to Workhorse',
    `Decomposed plan into ${mastermindPlan.tasks.length} workstream tasks and ${mastermindPlan.keyConstraints.length} operational constraints.`,
    'handoff'
  );

  // Stage 2: Workhorse drafts Schedule, Budget, and Checklist
  throwIfAborted(signal);
  setStage('workhorse-draft', {
    mastermind: 'completed',
    workhorse: 'working',
    'devils-advocate': 'idle',
  });
  pushActivity(
    'workhorse',
    1,
    'Drafting schedule, budget split, and checklist',
    'Executing Mastermind assignments across timeline blocks, cost allocations, and operational tasks.',
    'info'
  );

  let currentPlan = await invokeWorkhorseDraft(input, mastermindPlan, signal);
  throwIfAborted(signal);
  let validation = buildValidatorSummary(currentPlan, input);
  let validatorIssues = collectAllValidatorIssues(validation);

  pushActivity(
    'workhorse',
    1,
    'Initial draft submitted for audit',
    `Drafted ${currentPlan.schedule.length} schedule blocks, ${currentPlan.budget.length} budget lines (${validation.totalAllocated} ${input.currency}), and ${currentPlan.checklist.length} checklist items.`,
    'handoff'
  );

  // Stage 3: Devil's Advocate audits the draft + deterministic validator findings
  throwIfAborted(signal);
  setStage('devils-advocate', {
    mastermind: 'completed',
    workhorse: 'completed',
    'devils-advocate': 'reviewing',
  });
  pushActivity(
    'devils-advocate',
    1,
    'Auditing plan for clashes, overspending, and risks',
    validatorIssues.length > 0
      ? `Programmatic validators flagged ${validatorIssues.length} hard issue(s); conducting deep logistics & risk review.`
      : 'Math and time-overlap validators passed; auditing guest bottlenecks, realism, and forgotten essentials.',
    'info'
  );

  const auditRound1 = await invokeDevilsAdvocate({
    input,
    blueprint: mastermindPlan,
    plan: currentPlan,
    validatorIssues,
    round: 1,
    signal,
  });
  throwIfAborted(signal);

  const round1TaggedFindings: RiskFinding[] = (auditRound1.findings || []).map((f, idx) => ({
    ...f,
    id: f.id || `da-find-1-${idx + 1}`,
    fingerprint: buildFindingFingerprint(f.area, f.title),
    status: f.severity === 'Advisory' ? 'ADVISORY' : 'OPEN',
  }));

  const criticalOrWarningFindings = round1TaggedFindings.filter(
    (f) => f.severity === 'Critical' || f.severity === 'Warning'
  );
  const shouldRevise =
    MAX_REVISION_ROUNDS > 0 &&
    (Boolean(auditRound1.needsRevision) ||
      validatorIssues.length > 0 ||
      criticalOrWarningFindings.length > 0);

  const revisionHistory: RevisionRecord[] = [];
  let finalFindings: RiskFinding[] = round1TaggedFindings;
  let residualRisks = auditRound1.residualRisks || [];
  let executiveSummary = auditRound1.critiqueSummary;
  let round2Audit: DevilsAdvocateOutput | null = null;

  if (shouldRevise) {
    const draftTotalBudget = validation.totalAllocated;
    const draftScheduleIssues = validation.scheduleIssues.length;

    pushActivity(
      'devils-advocate',
      1,
      'Rejected draft — sent back to Workhorse',
      `Flagged ${round1TaggedFindings.length} finding(s) (${criticalOrWarningFindings.length} blocking) and ${validatorIssues.length} validator issue(s).`,
      'flagged'
    );

    // Stage 4: Workhorse revises the plan based on Devil's Advocate feedback
    throwIfAborted(signal);
    setStage('workhorse-revision', {
      mastermind: 'completed',
      workhorse: 'revising',
      'devils-advocate': 'reviewing',
    });
    pushActivity(
      'workhorse',
      2,
      'Revising plan against audit feedback',
      'Addressing every Critical/Warning finding and validator error flagged by Devil\'s Advocate.',
      'info'
    );

    currentPlan = await invokeWorkhorseRevision({
      input,
      blueprint: mastermindPlan,
      previousPlan: currentPlan,
      findings: round1TaggedFindings,
      validatorIssues,
      critiqueSummary: auditRound1.critiqueSummary,
      signal,
    });
    throwIfAborted(signal);

    validation = buildValidatorSummary(currentPlan, input);
    validatorIssues = collectAllValidatorIssues(validation);

    pushActivity(
      'workhorse',
      2,
      'Submitted revised plan for Round 2 verification',
      `Submitted ${currentPlan.fixesApplied.length} reported fix(es); re-running deterministic validators and Devil's Advocate Round 2.`,
      'handoff'
    );

    // Stage 5: Genuine Round 2 Verification by Devil's Advocate
    throwIfAborted(signal);
    setStage('final-verification', {
      mastermind: 'completed',
      workhorse: 'completed',
      'devils-advocate': 'reviewing',
    });
    pushActivity(
      'devils-advocate',
      2,
      'Performing Round 2 re-audit on revised plan',
      validatorIssues.length > 0
        ? `Post-revision validators still report ${validatorIssues.length} issue(s); auditing remaining gaps.`
        : 'Post-revision deterministic validators passed; auditing revised plan to verify Round 1 fixes.',
      'info'
    );

    const round2Result = await invokeDevilsAdvocate({
      input,
      blueprint: mastermindPlan,
      plan: currentPlan,
      validatorIssues,
      round: 2,
      priorFindings: round1TaggedFindings,
      signal,
    });
    throwIfAborted(signal);
    round2Audit = round2Result;

    const round2FindingsRaw = (round2Result.findings || []).map((f, idx) => ({
      ...f,
      id: f.id || `da-find-2-${idx + 1}`,
      fingerprint: buildFindingFingerprint(f.area, f.title),
    }));

    const round2ExplicitResolvedIds = new Set(round2Result.resolvedFindingIds ?? []);
    const round2ActiveByFingerprint = new Map(
      round2FindingsRaw.map((f) => [f.fingerprint, f])
    );
    const round2ActiveById = new Map(round2FindingsRaw.map((f) => [f.id, f]));
    const matchedRound2Fingerprints = new Set<string>();

    const evaluatedRound1: RiskFinding[] = round1TaggedFindings.map((finding) => {
      const fp = finding.fingerprint ?? buildFindingFingerprint(finding.area, finding.title);
      const matchingRound2 = round2ActiveById.get(finding.id) ?? round2ActiveByFingerprint.get(fp);
      const areaStillFailsValidator = isAreaFailingDeterministicCheck(finding.area, validation);

      if (matchingRound2) {
        matchedRound2Fingerprints.add(matchingRound2.fingerprint);
      }

      if (finding.severity === 'Advisory') {
        const isResolved =
          round2ExplicitResolvedIds.has(finding.id) && !matchingRound2 && !areaStillFailsValidator;
        return {
          ...finding,
          status: isResolved ? 'RESOLVED' : 'ADVISORY',
          resolutionNote: isResolved ? 'Verified addressed in Round 2 audit.' : undefined,
        };
      }

      if (areaStillFailsValidator) {
        return {
          ...finding,
          status: 'UNRESOLVED',
          resolutionNote: `Deterministic ${finding.area.toLowerCase()} validator still fails after revision.`,
        };
      }

      if (matchingRound2 && (matchingRound2.severity === 'Critical' || matchingRound2.severity === 'Warning')) {
        return {
          ...finding,
          status: 'UNRESOLVED',
          resolutionNote: matchingRound2.detail,
        };
      }

      const explicitlyResolved = round2ExplicitResolvedIds.has(finding.id);
      const round2ClearedAllBlocking =
        !round2Result.needsRevision &&
        !round2FindingsRaw.some(
          (f) => f.area === finding.area && (f.severity === 'Critical' || f.severity === 'Warning')
        );

      if (explicitlyResolved || round2ClearedAllBlocking) {
        return {
          ...finding,
          status: 'RESOLVED',
          resolutionNote: 'Verified resolved in Round 2 Devil\'s Advocate audit.',
        };
      }

      return {
        ...finding,
        status: 'UNRESOLVED',
        resolutionNote: 'Resolution not verified in Round 2 audit; issue remains open.',
      };
    });

    const newlyDiscoveredRound2: RiskFinding[] = round2FindingsRaw
      .filter((f) => !matchedRound2Fingerprints.has(f.fingerprint) && !round1TaggedFindings.some((r1) => r1.id === f.id))
      .map((f) => ({
        id: f.id,
        fingerprint: f.fingerprint,
        severity: f.severity,
        area: f.area,
        title: f.title,
        detail: f.detail,
        recommendedFix: f.recommendedFix,
        status: f.severity === 'Advisory' ? 'ADVISORY' : 'UNRESOLVED',
        resolutionNote: 'Identified during Round 2 re-audit after bounded revision limit was reached.',
      }));

    finalFindings = [...evaluatedRound1, ...newlyDiscoveredRound2];

    const resolvedCount = finalFindings.filter((f) => f.status === 'RESOLVED').length;
    const unresolvedCount = finalFindings.filter(
      (f) => f.status === 'UNRESOLVED' || f.status === 'OPEN'
    ).length;

    const revisionRecord: RevisionRecord = {
      round: 1,
      issuesFlagged: round1TaggedFindings.length,
      criticalCount: round1TaggedFindings.filter((f) => f.severity === 'Critical').length,
      warningCount: round1TaggedFindings.filter((f) => f.severity === 'Warning').length,
      critiqueSummary: auditRound1.critiqueSummary,
      fixesApplied: currentPlan.fixesApplied,
      draftTotalBudget,
      revisedTotalBudget: validation.totalAllocated,
      draftScheduleIssues,
      revisedScheduleIssues: validation.scheduleIssues.length,
      resolvedCount,
      unresolvedCount,
      round2CritiqueSummary: round2Audit.critiqueSummary,
    };

    revisionHistory.push(revisionRecord);
    emit({ type: 'revision_update', record: revisionRecord });

    residualRisks =
      round2Audit.residualRisks && round2Audit.residualRisks.length > 0
        ? round2Audit.residualRisks
        : residualRisks;

    const round2HasBlockingFindings = finalFindings.some(
      (f) =>
        (f.status === 'UNRESOLVED' || f.status === 'OPEN') &&
        (f.severity === 'Critical' || f.severity === 'Warning')
    );

    const passedRound2 =
      validatorIssues.length === 0 && !round2Audit.needsRevision && !round2HasBlockingFindings;

    executiveSummary = round2Audit.critiqueSummary || auditRound1.critiqueSummary;

    pushActivity(
      'devils-advocate',
      2,
      passedRound2
        ? 'Revision verified and approved in Round 2'
        : 'Round 2 audit found unresolved blocking issues',
      passedRound2
        ? `Round 2 audit verified ${resolvedCount} fixed issue(s); deterministic budget, schedule, and checklist checks all pass.`
        : `Round 2 audit kept plan unapproved: ${unresolvedCount} unresolved finding(s) and ${validatorIssues.length} validator issue(s) remain after ${MAX_REVISION_ROUNDS} revision pass.`,
      passedRound2 ? 'resolved' : 'flagged'
    );
  } else {
    pushActivity(
      'devils-advocate',
      1,
      'Approved draft on first pass',
      `No blocking defects found (${round1TaggedFindings.length} advisory item(s)).`,
      'resolved'
    );
  }

  const hasBlockingUnresolved = finalFindings.some(
    (f) =>
      (f.status === 'UNRESOLVED' || f.status === 'OPEN') &&
      (f.severity === 'Critical' || f.severity === 'Warning')
  );

  let verdict: AuditVerdict;
  if (revisionHistory.length > 0) {
    const passedRound2 =
      validatorIssues.length === 0 && !round2Audit?.needsRevision && !hasBlockingUnresolved;
    verdict = passedRound2 ? 'Approved after Revision' : 'Unresolved Issues';
  } else if (validatorIssues.length > 0 || auditRound1.needsRevision || hasBlockingUnresolved) {
    verdict = 'Needs Revision';
  } else if (finalFindings.length === 0) {
    verdict = 'Approved on First Pass';
  } else {
    verdict = 'Approved with Advisories';
  }

  setStage('completed', {
    mastermind: 'completed',
    workhorse: 'completed',
    'devils-advocate':
      verdict === 'Unresolved Issues' || verdict === 'Needs Revision' ? 'error' : 'completed',
  });

  const result: EventPlanResult = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    source: 'ai-live',
    input,
    mastermind: mastermindPlan,
    schedule: currentPlan.schedule,
    budget: currentPlan.budget,
    checklist: currentPlan.checklist,
    riskReport: {
      verdict,
      executiveSummary,
      revisionCount: revisionHistory.length,
      revisionHistory,
      findings: finalFindings,
      residualRisks,
    },
    validation,
    activityLog,
  };

  emit({ type: 'complete', result });
  logger.info(
    'Orchestrator',
    `Completed Agent Trio run for "${input.title}" -> Verdict: ${verdict}, Revisions: ${revisionHistory.length}`
  );

  return result;
}

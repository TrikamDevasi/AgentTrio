import assert from 'node:assert/strict';
import test from 'node:test';
import type { EventInput, MastermindPlan, StreamEvent } from '../../src/types/event';
import type { DevilsAdvocateOutput } from '../agents/devils-advocate/devils-advocate.schema';
import type { WorkhorseOutput } from '../agents/workhorse/workhorse.schema';
import { RequestCancelledError } from '../utils/gemini';
import { orchestrateEventPlan } from './event-orchestrator';

const BASE_INPUT: EventInput = {
  title: 'TechSpark College Fest',
  eventType: 'College Fest',
  date: '2027-02-20',
  startTime: '09:00',
  endTime: '17:00',
  budget: 100000,
  currency: 'INR',
  guests: 200,
  venue: 'Main Auditorium',
  notes: 'Keynote, lunch, evening showcase',
};

const VALID_MASTERMIND: MastermindPlan = {
  strategySummary: 'Use staggered dining and protect 10% contingency.',
  keyConstraints: ['Hard cap 100,000 INR', '200 guests require >=20m lunch buffer'],
  budgetGuideline: 'Catering 40%, AV 25%, Venue 25%, Contingency 10%',
  timingGuideline: 'Zero clashes; 15m transitions',
  tasks: [
    {
      id: 'mm-1',
      title: 'Build non-overlapping timeline',
      workstream: 'schedule',
      assignedTo: 'Workhorse',
      priority: 'HIGH',
      objective: 'Schedule setup through wrap-up without overlaps',
      targetConstraint: 'Zero clashes',
    },
    {
      id: 'mm-2',
      title: 'Allocate 100,000 INR with contingency',
      workstream: 'budget',
      assignedTo: 'Workhorse',
      priority: 'HIGH',
      objective: 'Keep total <= 100,000 INR with 10% buffer',
      targetConstraint: 'Sum <= 100,000',
    },
  ],
};

function makeValidWorkhorsePlan(overrides: Partial<WorkhorseOutput> = {}): WorkhorseOutput {
  return {
    schedule: [
      { id: 's1', startTime: '08:00', endTime: '09:00', durationMinutes: 60, title: 'Setup & AV', phase: 'Setup', location: 'Main Auditorium', owner: 'AV Lead', notes: '' },
      { id: 's2', startTime: '09:00', endTime: '12:00', durationMinutes: 180, title: 'Morning Keynote & Demos', phase: 'Main Program', location: 'Main Auditorium', owner: 'Program Lead', notes: '' },
      { id: 's3', startTime: '12:00', endTime: '13:00', durationMinutes: 60, title: 'Staggered Lunch', phase: 'Food & Break', location: 'Quad', owner: 'Catering Lead', notes: '' },
      { id: 's4', startTime: '13:00', endTime: '17:00', durationMinutes: 240, title: 'Afternoon Showcase & Wrap', phase: 'Main Program', location: 'Main Auditorium', owner: 'Stage Lead', notes: '' },
    ],
    budget: [
      { id: 'b1', category: 'Catering & Water', allocated: 40000, percentage: 40, vendorOrScope: 'Campus Kitchen', priority: 'Essential', notes: '' },
      { id: 'b2', category: 'AV & Stage', allocated: 25000, percentage: 25, vendorOrScope: 'Sound Crew', priority: 'Essential', notes: '' },
      { id: 'b3', category: 'Venue & Signage', allocated: 25000, percentage: 25, vendorOrScope: 'Campus Ops', priority: 'High', notes: '' },
      { id: 'b4', category: 'Contingency Reserve', allocated: 10000, percentage: 10, vendorOrScope: 'Emergency Buffer', priority: 'Essential', notes: '' },
    ],
    checklist: [
      { id: 'c1', task: 'Confirm auditorium power and load-in slot', category: 'Venue', priority: 'Critical', dueWindow: 'T-14 days', owner: 'Ops Lead', completed: false },
      { id: 'c2', task: 'Lock veg/non-veg lunch counts', category: 'Catering', priority: 'High', dueWindow: 'T-7 days', owner: 'Food Lead', completed: false },
      { id: 'c3', task: 'Run stage microphone check', category: 'AV & Tech', priority: 'Critical', dueWindow: 'Day-of 08:15', owner: 'AV Lead', completed: false },
      { id: 'c4', task: 'Distribute QR entry passes', category: 'Marketing & Guests', priority: 'High', dueWindow: 'T-3 days', owner: 'Comms Lead', completed: false },
      { id: 'c5', task: 'Open registration desk lanes', category: 'Operations', priority: 'High', dueWindow: 'Day-of 08:30', owner: 'Volunteer Lead', completed: false },
      { id: 'c6', task: 'Stage first-aid kit and generator backup', category: 'Safety & Contingency', priority: 'Critical', dueWindow: 'Day-of 08:00', owner: 'Safety Officer', completed: false },
    ],
    fixesApplied: [],
    ...overrides,
  };
}

function makeOverrunDraft(): WorkhorseOutput {
  return makeValidWorkhorsePlan({
    budget: [
      { id: 'b1', category: 'Catering & Water', allocated: 60000, percentage: 60, vendorOrScope: 'Campus Kitchen', priority: 'Essential', notes: '' },
      { id: 'b2', category: 'AV & Stage', allocated: 35000, percentage: 35, vendorOrScope: 'Sound Crew', priority: 'Essential', notes: '' },
      { id: 'b3', category: 'Venue & Signage', allocated: 20000, percentage: 20, vendorOrScope: 'Campus Ops', priority: 'High', notes: '' },
    ],
  });
}

function makeRound1AuditNeedsRevision(): DevilsAdvocateOutput {
  return {
    needsRevision: true,
    critiqueSummary: 'Draft overspends 100,000 INR cap by 15,000 INR and omits contingency reserve.',
    findings: [
      {
        id: 'da-find-1-1',
        severity: 'Critical',
        area: 'Budget',
        title: 'Total budget exceeds 100,000 INR cap',
        detail: 'Allocated 115,000 INR across 3 items with no contingency reserve.',
        recommendedFix: 'Trim catering/AV by 25,000 INR and add 10,000 INR Contingency Reserve.',
      },
    ],
    residualRisks: [
      { id: 'rr-1', severity: 'Medium', risk: 'Peak lunch queue delays', mitigation: 'Open dual buffet lanes', owner: 'Catering Lead' },
    ],
  };
}

test('TEST 1–7: Mastermind -> Workhorse Draft -> DA Round 1 -> Workhorse Revision -> DA Round 2 -> Approved after Revision', async () => {
  let receivedMastermindInDraft: MastermindPlan | null = null;
  const round1PlansReceived: WorkhorseOutput[] = [];
  let revisionFindingsCount = 0;
  let revisionValidatorCount = 0;
  const daRounds: number[] = [];
  let round2PriorCount = 0;
  const events: StreamEvent[] = [];

  const draftPlan = makeOverrunDraft();
  const fixedPlan = makeValidWorkhorsePlan({
    fixesApplied: ['Reduced catering and AV costs to total 90,000 INR and added 10,000 INR Contingency Reserve.'],
  });

  const result = await orchestrateEventPlan(
    BASE_INPUT,
    (ev) => events.push(ev),
    {
      deps: {
        runMastermind: async () => VALID_MASTERMIND,
        runWorkhorseDraft: async (_input, blueprint) => {
          receivedMastermindInDraft = blueprint;
          return draftPlan;
        },
        runWorkhorseRevision: async (params) => {
          revisionFindingsCount = params.findings.length;
          revisionValidatorCount = params.validatorIssues.length;
          return fixedPlan;
        },
        runDevilsAdvocate: async (params) => {
          daRounds.push(params.round);
          if (params.round === 1) {
            round1PlansReceived.push(params.plan);
            return makeRound1AuditNeedsRevision();
          }
          round2PriorCount = params.priorFindings?.length ?? 0;
          assert.equal(params.validatorIssues.length, 0);
          return {
            needsRevision: false,
            critiqueSummary: 'Round 2 verified budget now sums to 100,000 INR with 10% reserve and zero overlaps.',
            resolvedFindingIds: ['da-find-1-1'],
            findings: [],
            residualRisks: [
              { id: 'rr-1', severity: 'Low', risk: 'Minor soundcheck delay', mitigation: 'Check mics at 08:15', owner: 'AV Lead' },
            ],
          };
        },
      },
    }
  );

  // TEST 1 & 2
  assert.deepEqual(receivedMastermindInDraft, VALID_MASTERMIND);
  assert.equal(round1PlansReceived[0]?.budget.length, 3);
  // TEST 3 & 4
  assert.equal(revisionFindingsCount, 1);
  assert.ok(revisionValidatorCount >= 1);
  // TEST 5 & 6
  assert.deepEqual(daRounds, [1, 2]);
  assert.equal(round2PriorCount, 1);
  // TEST 7
  assert.equal(result.riskReport.verdict, 'Approved after Revision');
  assert.equal(result.riskReport.findings[0].status, 'RESOLVED');
  assert.equal(result.riskReport.revisionHistory[0].resolvedCount, 1);
  assert.equal(result.riskReport.revisionHistory[0].unresolvedCount, 0);
  assert.ok(events.some((e) => e.type === 'revision_update'));
});

test('TEST 8 & 13: Remaining budget errors after revision produce Unresolved Issues and do NOT falsely mark findings resolved', async () => {
  const draft = makeOverrunDraft();
  const stillOverrunRevision = makeOverrunDraft(); // Failed to fix overspend!

  const result = await orchestrateEventPlan(BASE_INPUT, undefined, {
    deps: {
      runMastermind: async () => VALID_MASTERMIND,
      runWorkhorseDraft: async () => draft,
      runWorkhorseRevision: async () => stillOverrunRevision,
      runDevilsAdvocate: async (params) => {
        if (params.round === 1) return makeRound1AuditNeedsRevision();
        // Even if Round 2 model hallucinates needsRevision=false and resolvedFindingIds=['da-find-1-1'],
        // deterministic validator failure MUST block approval and keep finding UNRESOLVED!
        return {
          needsRevision: false,
          critiqueSummary: 'Looks fine to me.',
          resolvedFindingIds: ['da-find-1-1'],
          findings: [],
          residualRisks: [],
        };
      },
    },
  });

  assert.equal(result.riskReport.verdict, 'Unresolved Issues');
  assert.equal(result.validation.budgetValid, false);
  assert.equal(result.riskReport.findings[0].status, 'UNRESOLVED');
  assert.equal(result.riskReport.findings[0].fixApplied, undefined);
  assert.ok(result.riskReport.findings[0].resolutionNote?.includes('validator'));
});

test('TEST 9: Remaining schedule conflicts after revision produce Unresolved Issues', async () => {
  const overlappingSchedule = makeValidWorkhorsePlan({
    schedule: [
      { id: 's1', startTime: '09:00', endTime: '11:00', durationMinutes: 120, title: 'Session A', phase: 'Main Program', location: 'Hall', owner: 'Lead', notes: '' },
      { id: 's2', startTime: '10:30', endTime: '12:00', durationMinutes: 90, title: 'Session B', phase: 'Main Program', location: 'Hall', owner: 'Lead', notes: '' },
    ],
  });

  const result = await orchestrateEventPlan(BASE_INPUT, undefined, {
    deps: {
      runMastermind: async () => VALID_MASTERMIND,
      runWorkhorseDraft: async () => overlappingSchedule,
      runWorkhorseRevision: async () => overlappingSchedule,
      runDevilsAdvocate: async (params) => ({
        needsRevision: true,
        critiqueSummary: params.round === 1 ? 'Schedule has overlap.' : 'Schedule still overlaps in Round 2.',
        findings: [
          {
            id: `find-${params.round}`,
            severity: 'Critical',
            area: 'Schedule',
            title: 'Session overlap 30 minutes',
            detail: 'Session A and Session B collide.',
            recommendedFix: 'Move Session B to 11:00.',
          },
        ],
        residualRisks: [],
      }),
    },
  });

  assert.equal(result.riskReport.verdict, 'Unresolved Issues');
  assert.equal(result.validation.scheduleValid, false);
  assert.ok(result.riskReport.findings.every((f) => f.status === 'UNRESOLVED'));
});

test('TEST 10 & 11: Failed second audit never yields false approval and enforces MAX_REVISION_ROUNDS=1', async () => {
  let revisionCalls = 0;
  let daCalls = 0;

  const result = await orchestrateEventPlan(BASE_INPUT, undefined, {
    deps: {
      runMastermind: async () => VALID_MASTERMIND,
      runWorkhorseDraft: async () => makeOverrunDraft(),
      runWorkhorseRevision: async () => {
        revisionCalls += 1;
        return makeValidWorkhorsePlan();
      },
      runDevilsAdvocate: async (params) => {
        daCalls += 1;
        if (params.round === 1) return makeRound1AuditNeedsRevision();
        return {
          needsRevision: true,
          critiqueSummary: 'Round 2 still identifies unmitigated AV single point of failure.',
          resolvedFindingIds: ['da-find-1-1'],
          findings: [
            {
              id: 'da-find-2-1',
              severity: 'Critical',
              area: 'Logistics',
              title: 'No backup audio mixer reserved',
              detail: 'Live concert has no failover audio path.',
              recommendedFix: 'Reserve secondary mixer.',
            },
          ],
          residualRisks: [],
        };
      },
    },
  });

  assert.equal(revisionCalls, 1);
  assert.equal(daCalls, 2);
  assert.equal(result.riskReport.verdict, 'Unresolved Issues');
  const resolved = result.riskReport.findings.find((f) => f.id === 'da-find-1-1');
  const newRound2 = result.riskReport.findings.find((f) => f.id === 'da-find-2-1');
  assert.equal(resolved?.status, 'RESOLVED');
  assert.equal(newRound2?.status, 'UNRESOLVED');
});

test('TEST 12: AI failures reject cleanly and AbortSignal cancels downstream stages immediately', async () => {
  await assert.rejects(
    () =>
      orchestrateEventPlan(BASE_INPUT, undefined, {
        deps: {
          runMastermind: async () => {
            throw new Error('503 UNAVAILABLE');
          },
        },
      }),
    /503 UNAVAILABLE/
  );

  const controller = new AbortController();
  let workhorseCalled = false;

  await assert.rejects(
    () =>
      orchestrateEventPlan(BASE_INPUT, undefined, {
        signal: controller.signal,
        deps: {
          runMastermind: async () => {
            controller.abort();
            return VALID_MASTERMIND;
          },
          runWorkhorseDraft: async () => {
            workhorseCalled = true;
            return makeValidWorkhorsePlan();
          },
        },
      }),
    (err: unknown) => err instanceof RequestCancelledError
  );

  assert.equal(workhorseCalled, false);
});

test('First pass without blocking defects produces Approved on First Pass without calling revision', async () => {
  let revisionCalled = false;

  const result = await orchestrateEventPlan(BASE_INPUT, undefined, {
    deps: {
      runMastermind: async () => VALID_MASTERMIND,
      runWorkhorseDraft: async () => makeValidWorkhorsePlan(),
      runWorkhorseRevision: async () => {
        revisionCalled = true;
        return makeValidWorkhorsePlan();
      },
      runDevilsAdvocate: async () => ({
        needsRevision: false,
        critiqueSummary: 'All budgets, timings, and safety checks are sound.',
        findings: [],
        residualRisks: [],
      }),
    },
  });

  assert.equal(revisionCalled, false);
  assert.equal(result.riskReport.verdict, 'Approved on First Pass');
  assert.equal(result.riskReport.revisionCount, 0);
});

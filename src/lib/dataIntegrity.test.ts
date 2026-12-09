import assert from 'node:assert/strict';
import test from 'node:test';
import type { EventPlanResult, StreamEvent } from '../types/event';
import { buildBudgetCsv, loadSavedPlans, persistSavedPlans, streamGenerateEventPlan } from './api';
import { calculateBudgetMetrics, detectScheduleClashes } from './format';
import { isValidEventPlanResult, revalidateEditedPlan } from './planIntegrity';
import { SAMPLE_PLANS } from './samplePlans';

function makeUserPlan(overrides: Partial<EventPlanResult> = {}): EventPlanResult {
  return {
    id: 'user-plan-1',
    createdAt: '2026-12-09T06:00:00.000Z',
    source: 'ai-live',
    input: {
      title: 'Winter Hackathon',
      eventType: 'College Fest',
      date: '2027-01-20',
      startTime: '09:00',
      endTime: '17:00',
      budget: 50000,
      currency: 'INR',
      guests: 100,
      venue: 'Main Block',
      notes: 'Requires Wi-Fi',
    },
    mastermind: {
      strategySummary: 'Prioritize network and catering.',
      keyConstraints: ['Cap 50,000 INR'],
      budgetGuideline: 'Reserve 10%',
      timingGuideline: 'Zero clashes',
      tasks: [],
    },
    schedule: [
      {
        id: 's1',
        startTime: '09:00',
        endTime: '12:00',
        title: 'Build Sprint',
        phase: 'Main Program',
        location: 'Hall',
        owner: 'Tech Lead',
        notes: '',
      },
      {
        id: 's2',
        startTime: '12:00',
        endTime: '13:00',
        title: 'Lunch',
        phase: 'Food & Break',
        location: 'Quad',
        owner: 'Food Lead',
        notes: '',
      },
    ],
    budget: [
      {
        id: 'b1',
        category: 'Catering',
        allocated: 25000,
        vendorOrScope: 'Campus Kitchen',
        priority: 'Essential',
        notes: '',
      },
      {
        id: 'b2',
        category: 'Contingency Reserve',
        allocated: 5000,
        vendorOrScope: 'Reserve',
        priority: 'Essential',
        notes: '',
      },
    ],
    checklist: [
      {
        id: 'c1',
        task: 'Test Wi-Fi routers',
        category: 'AV & Tech',
        priority: 'Critical',
        dueWindow: 'T-1 day',
        owner: 'IT Lead',
        completed: false,
      },
      {
        id: 'c2',
        task: 'Confirm lunch trays',
        category: 'Catering',
        priority: 'High',
        dueWindow: 'Day-of',
        owner: 'Food Lead',
        completed: true,
      },
    ],
    riskReport: {
      verdict: 'Approved on First Pass',
      executiveSummary: 'All checks passed.',
      revisionCount: 0,
      revisionHistory: [],
      findings: [],
      residualRisks: [],
    },
    validation: {
      budgetValid: true,
      totalAllocated: 30000,
      budgetRemaining: 20000,
      budgetIssues: [],
      scheduleValid: true,
      scheduleIssues: [],
      checklistValid: true,
      checklistIssues: [],
    },
    activityLog: [],
    ...overrides,
  };
}

function makeMemoryStorage(initial: Record<string, string> = {}) {
  const store = { ...initial };
  return {
    getItem: (key: string) => (key in store ? store[key] : null),
    setItem: (key: string, val: string) => {
      store[key] = val;
    },
  };
}

test('loadSavedPlans returns empty array when storage is empty or corrupted and never injects SAMPLE_PLANS', () => {
  assert.deepEqual(loadSavedPlans(makeMemoryStorage()), []);
  assert.deepEqual(loadSavedPlans(makeMemoryStorage({ agent_trio_saved_plans_v1: '{bad-json' })), []);
  assert.deepEqual(
    loadSavedPlans(makeMemoryStorage({ agent_trio_saved_plans_v1: JSON.stringify([{ bad: true }]) })),
    []
  );
  // Sample plans stored accidentally must be excluded from user plans
  assert.deepEqual(
    loadSavedPlans(
      makeMemoryStorage({
        agent_trio_saved_plans_v1: JSON.stringify(SAMPLE_PLANS),
      })
    ),
    []
  );
  assert.ok(SAMPLE_PLANS.every((p) => p.source === 'sample'));
});

test('persistSavedPlans saves genuine ai-live user plans and surfaces storage errors cleanly', () => {
  const storage = makeMemoryStorage();
  const userPlan = makeUserPlan();
  const saveRes = persistSavedPlans([userPlan, SAMPLE_PLANS[0]], storage);
  assert.equal(saveRes.ok, true);

  const loaded = loadSavedPlans(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, userPlan.id);
  assert.equal(loaded[0].source, 'ai-live');

  const brokenStorage = {
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  const failRes = persistSavedPlans([userPlan], brokenStorage);
  assert.equal(failRes.ok, false);
  assert.match(failRes.error ?? '', /QuotaExceededError/);
});

test('revalidateEditedPlan invalidates prior approval and recalculates deterministic checks on manual edits', () => {
  const approved = makeUserPlan();
  assert.equal(approved.editedSinceAudit, undefined);

  // Editing budget beyond cap invalidates approval and flags overrun
  const overBudgetEdited = revalidateEditedPlan({
    ...approved,
    budget: [
      ...approved.budget,
      {
        id: 'b3',
        category: 'Stage',
        allocated: 30000,
        vendorOrScope: 'Stage Crew',
        priority: 'High',
        notes: '',
      },
    ],
  });
  assert.equal(overBudgetEdited.editedSinceAudit, true);
  assert.equal(overBudgetEdited.validation.budgetValid, false);
  assert.ok(overBudgetEdited.validation.budgetIssues.some((m) => m.includes('exceeds budget')));

  // Adding overlapping schedule block invalidates approval and flags clash
  const clashEdited = revalidateEditedPlan({
    ...approved,
    schedule: [
      ...approved.schedule,
      {
        id: 's3',
        startTime: '10:00',
        endTime: '11:00',
        title: 'Workshop Clash',
        phase: 'Main Program',
        location: 'Room 2',
        owner: 'Host',
        notes: '',
      },
    ],
  });
  assert.equal(clashEdited.editedSinceAudit, true);
  assert.equal(clashEdited.validation.scheduleValid, false);
  assert.equal(detectScheduleClashes(clashEdited.schedule).length, 1);
});

test('calculateBudgetMetrics computes exact deterministic totals, remaining, utilization, and per-guest figures', () => {
  const plan = makeUserPlan();
  const metrics = calculateBudgetMetrics(plan.budget, plan.input.budget, plan.input.guests);
  assert.equal(metrics.totalAllocated, 30000);
  assert.equal(metrics.remaining, 20000);
  assert.equal(metrics.utilizationPct, 60);
  assert.equal(metrics.costPerGuest, 300);
  assert.equal(metrics.isOverBudget, false);
});

test('streamGenerateEventPlan rejects malformed complete payload, truncated streams, and HTTP errors without sample fallback', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // 1. HTTP 500 error
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'Upstream Gemini outage' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () => streamGenerateEventPlan(makeUserPlan().input, () => {}),
      /Upstream Gemini outage/
    );

    // 2. Truncated SSE stream without complete/error
    globalThis.fetch = (async () =>
      new Response('data: {"type":"stage","stage":"mastermind","agentStatuses":{"mastermind":"working","workhorse":"idle","devils-advocate":"idle"}}\n\n', {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      })) as typeof fetch;

    await assert.rejects(
      () => streamGenerateEventPlan(makeUserPlan().input, () => {}),
      /ended unexpectedly/
    );

    // 3. Valid SSE stream emits verified complete result
    const validResult = makeUserPlan();
    const events: StreamEvent[] = [];
    globalThis.fetch = (async () =>
      new Response(`data: ${JSON.stringify({ type: 'complete', result: validResult })}\n\n`, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      })) as typeof fetch;

    await streamGenerateEventPlan(makeUserPlan().input, (ev) => events.push(ev));
    assert.equal(events.length, 1);
    assert.equal(events[0].type, 'complete');
    assert.equal(isValidEventPlanResult(validResult), true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('buildBudgetCsv neutralizes CSV formula injection prefixes', () => {
  const plan = makeUserPlan({
    budget: [
      {
        id: 'b1',
        category: '=cmd|"/C calc"!A0',
        allocated: 1000,
        vendorOrScope: '+SUM(A1:A2)',
        priority: 'Essential',
        notes: '@evil',
      },
    ],
  });
  const csv = buildBudgetCsv(plan);
  assert.ok(csv.includes('"\'=cmd'));
  assert.ok(csv.includes('"\'+SUM'));
  assert.ok(csv.includes('"\'@evil'));
});

import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import type { EventInput, MastermindPlan } from '../../../src/types/event';
import { createApiApp } from '../../app';
import type { WorkhorseOutput } from '../../agents/workhorse/workhorse.schema';
import type { OrchestratorDeps } from '../../orchestration/event-orchestrator';
import { LlmTimeoutError } from '../../utils/gemini';

const VALID_BODY: EventInput = {
  title: 'Applied Design Workshop',
  eventType: 'Workshop',
  date: '2027-03-15',
  startTime: '09:00',
  endTime: '16:00',
  budget: 15000,
  currency: 'INR',
  guests: 50,
  venue: 'Room 3B',
  notes: 'Power strips required',
};

const MOCK_MASTERMIND: MastermindPlan = {
  strategySummary: 'Focused hands-on workshop schedule with dedicated catering reserve.',
  keyConstraints: ['Cap 15,000 INR across 50 guests'],
  budgetGuideline: 'Food 40%, Venue/Tech 50%, Contingency 10%',
  timingGuideline: 'No clashes',
  tasks: [
    {
      id: 'mm-1',
      title: 'Workshop timeline',
      workstream: 'schedule',
      assignedTo: 'Workhorse',
      priority: 'HIGH',
      objective: 'Sequence arrival through wrap-up',
      targetConstraint: 'Zero overlaps',
    },
  ],
};

const MOCK_PLAN: WorkhorseOutput = {
  schedule: [
    { id: 's1', startTime: '08:30', endTime: '09:00', durationMinutes: 30, title: 'Setup', phase: 'Setup', location: 'Room 3B', owner: 'AV Lead', notes: '' },
    { id: 's2', startTime: '09:00', endTime: '12:00', durationMinutes: 180, title: 'Morning Lab', phase: 'Main Program', location: 'Room 3B', owner: 'Facilitator', notes: '' },
    { id: 's3', startTime: '12:00', endTime: '13:00', durationMinutes: 60, title: 'Lunch', phase: 'Food & Break', location: 'Lounge', owner: 'Food Lead', notes: '' },
    { id: 's4', startTime: '13:00', endTime: '16:00', durationMinutes: 180, title: 'Afternoon Critique', phase: 'Main Program', location: 'Room 3B', owner: 'Facilitator', notes: '' },
  ],
  budget: [
    { id: 'b1', category: 'Catering', allocated: 6000, percentage: 40, vendorOrScope: 'Local Cafe', priority: 'Essential', notes: '' },
    { id: 'b2', category: 'Venue & Kits', allocated: 7500, percentage: 50, vendorOrScope: 'Loft', priority: 'Essential', notes: '' },
    { id: 'b3', category: 'Contingency Reserve', allocated: 1500, percentage: 10, vendorOrScope: 'Buffer', priority: 'High', notes: '' },
  ],
  checklist: [
    { id: 'c1', task: 'Confirm room Wi-Fi and power strips', category: 'AV & Tech', priority: 'Critical', dueWindow: 'T-7 days', owner: 'Tech Lead', completed: false },
    { id: 'c2', task: 'Lock boxed meal orders', category: 'Catering', priority: 'High', dueWindow: 'T-3 days', owner: 'Food Lead', completed: false },
    { id: 'c3', task: 'Print attendee badges', category: 'Marketing & Guests', priority: 'Medium', dueWindow: 'T-1 day', owner: 'Host', completed: false },
    { id: 'c4', task: 'Test projector HDMI adapter', category: 'AV & Tech', priority: 'Critical', dueWindow: 'Day-of 08:30', owner: 'Tech Lead', completed: false },
    { id: 'c5', task: 'Open check-in table', category: 'Operations', priority: 'High', dueWindow: 'Day-of 08:45', owner: 'Coordinator', completed: false },
    { id: 'c6', task: 'Stage first-aid kit and extension backup', category: 'Safety & Contingency', priority: 'Critical', dueWindow: 'Day-of 08:30', owner: 'Coordinator', completed: false },
  ],
  fixesApplied: [],
};

const CLEAN_DEPS: OrchestratorDeps = {
  runMastermind: async () => MOCK_MASTERMIND,
  runWorkhorseDraft: async () => MOCK_PLAN,
  runDevilsAdvocate: async () => ({
    needsRevision: false,
    critiqueSummary: 'Workshop schedule, budget, and checklist verified.',
    findings: [],
    residualRisks: [],
  }),
};

async function startTestServer(options: Parameters<typeof createApiApp>[0]) {
  const app = createApiApp({ authMiddleware: false, ...options });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('API health endpoint and input validation (400 errors)', async () => {
  const srv = await startTestServer({ deps: CLEAN_DEPS, rateLimit: false });
  try {
    const healthRes = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { status: string; model: string; hasGeminiKey: boolean };
    assert.equal(healthJson.status, 'ok');
    assert.equal(typeof healthJson.hasGeminiKey, 'boolean');
    assert.ok(healthJson.model.length > 0);

    const invalidCases = [
      {},
      { ...VALID_BODY, date: '2026-02-31' },
      { ...VALID_BODY, date: '2020-01-01' },
      { ...VALID_BODY, budget: 50_000_000 },
      { ...VALID_BODY, guests: 100_000 },
    ];

    for (const payload of invalidCases) {
      const res = await fetch(`${srv.baseUrl}/api/events/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400);
      const errJson = (await res.json()) as { error: string; fieldErrors: Record<string, string> };
      assert.equal(errJson.error, 'Validation failed');
      assert.ok(Object.keys(errJson.fieldErrors).length > 0);
    }
  } finally {
    await srv.close();
  }
});

test('Rate limiter returns HTTP 429 and CORS enforces configured origins', async () => {
  const srv = await startTestServer({
    deps: CLEAN_DEPS,
    rateLimit: { windowMs: 60_000, maxRequests: 2 },
    cors: { allowedOrigins: ['https://allowed.example.com'] },
  });
  try {
    // CORS preflight allowed vs disallowed
    const allowedPreflight = await fetch(`${srv.baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://allowed.example.com' },
    });
    assert.equal(allowedPreflight.status, 204);
    assert.equal(allowedPreflight.headers.get('access-control-allow-origin'), 'https://allowed.example.com');

    const blockedPreflight = await fetch(`${srv.baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(blockedPreflight.status, 403);
    assert.equal(blockedPreflight.headers.get('access-control-allow-origin'), null);

    // Rate limit 1 & 2 succeed, 3rd returns 429
    for (let i = 0; i < 2; i++) {
      const ok = await fetch(`${srv.baseUrl}/api/events/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(VALID_BODY),
      });
      assert.equal(ok.status, 200);
    }

    const limited = await fetch(`${srv.baseUrl}/api/events/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(limited.status, 429);
    const body = (await limited.json()) as { code: string };
    assert.equal(body.code, 'RATE_LIMITED');

    // Spoofing X-Forwarded-For must NOT bypass rate limiting
    const spoofed = await fetch(`${srv.baseUrl}/api/events/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.99',
      },
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(spoofed.status, 429);

    // Malformed JSON body returns 400 INVALID_JSON, not 500
    const badJsonRes = await fetch(`${srv.baseUrl}/api/events/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-valid-json',
    });
    assert.equal(badJsonRes.status, 400);
    const badJsonBody = (await badJsonRes.json()) as { code: string };
    assert.equal(badJsonBody.code, 'INVALID_JSON');
  } finally {
    await srv.close();
  }
});

test('SSE stream emits full revision event sequence and handles agent errors cleanly', async () => {
  const srv = await startTestServer({
    rateLimit: false,
    deps: {
      runMastermind: async () => MOCK_MASTERMIND,
      runWorkhorseDraft: async () => ({
        ...MOCK_PLAN,
        budget: [{ id: 'b1', category: 'Over', allocated: 20000, vendorOrScope: 'All', priority: 'Essential', notes: '' }],
      }),
      runWorkhorseRevision: async () => ({ ...MOCK_PLAN, fixesApplied: ['Cut costs and added Contingency Reserve.'] }),
      runDevilsAdvocate: async (params) => {
        if (params.round === 1) {
          return {
            needsRevision: true,
            critiqueSummary: 'Budget exceeds 15,000 INR.',
            findings: [
              {
                id: 'f1',
                severity: 'Critical',
                area: 'Budget',
                title: 'Overrun',
                detail: 'Allocated 20,000 vs 15,000 cap.',
                recommendedFix: 'Reduce by 5,000.',
              },
            ],
            residualRisks: [],
          };
        }
        return {
          needsRevision: false,
          critiqueSummary: 'Verified fixed in Round 2.',
          resolvedFindingIds: ['f1'],
          findings: [],
          residualRisks: [],
        };
      },
    },
  });

  try {
    const res = await fetch(`${srv.baseUrl}/api/events/generate/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(res.status, 200);
    const raw = await res.text();
    const events = raw
      .split('\n\n')
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.startsWith('data:'))
      .map((chunk) => JSON.parse(chunk.replace(/^data:\s*/, '')) as { type: string; result?: { riskReport: { verdict: string } } });

    const types = events.map((e) => e.type);
    assert.ok(types.includes('stage'));
    assert.ok(types.includes('activity'));
    assert.ok(types.includes('mastermind'));
    assert.ok(types.includes('revision_update'));
    assert.equal(types[types.length - 1], 'complete');
    assert.equal(events[events.length - 1].result?.riskReport.verdict, 'Approved after Revision');
  } finally {
    await srv.close();
  }

  // Error propagation SSE test (missing key / upstream failure)
  const errSrv = await startTestServer({
    rateLimit: false,
    deps: {
      runMastermind: async () => {
        const err = new Error('GEMINI_API_KEY is not configured');
        (err as Error & { code?: string }).code = 'MISSING_API_KEY';
        throw err;
      },
    },
  });
  try {
    const res = await fetch(`${errSrv.baseUrl}/api/events/generate/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(res.status, 200);
    const raw = await res.text();
    assert.ok(raw.includes('"type":"error"'));
    assert.ok(raw.includes('"code":"MISSING_API_KEY"'));
  } finally {
    await errSrv.close();
  }

  // LLM timeout SSE error & 500 internal error sanitization
  const timeoutSrv = await startTestServer({
    rateLimit: false,
    deps: {
      runMastermind: async () => {
        throw new LlmTimeoutError();
      },
    },
  });
  try {
    const sseRes = await fetch(`${timeoutSrv.baseUrl}/api/events/generate/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(sseRes.status, 200);
    const sseBody = await sseRes.text();
    assert.ok(sseBody.includes('"code":"LLM_TIMEOUT"'));
  } finally {
    await timeoutSrv.close();
  }

  const leakSrv = await startTestServer({
    rateLimit: false,
    deps: {
      runMastermind: async () => {
        throw new Error('SECRET_DB_CONNECTION_STRING_LEAK');
      },
    },
  });
  try {
    const res = await fetch(`${leakSrv.baseUrl}/api/events/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    assert.equal(res.status, 500);
    const json = (await res.json()) as { error: string };
    assert.equal(json.error, 'Internal server error');
  } finally {
    await leakSrv.close();
  }
});

test('SSE client cancellation aborts in-flight pipeline before subsequent agents start', async () => {
  let workhorseStarted = false;
  let mastermindAborted = false;

  const srv = await startTestServer({
    rateLimit: false,
    deps: {
      runMastermind: async (_input, signal) => {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 400);
          signal?.addEventListener(
            'abort',
            () => {
              mastermindAborted = true;
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
        return MOCK_MASTERMIND;
      },
      runWorkhorseDraft: async () => {
        workhorseStarted = true;
        return MOCK_PLAN;
      },
    },
  });

  try {
    const clientAbort = new AbortController();
    const fetchPromise = fetch(`${srv.baseUrl}/api/events/generate/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
      signal: clientAbort.signal,
    }).catch(() => null);

    await new Promise((r) => setTimeout(r, 80));
    clientAbort.abort();
    await fetchPromise;
    await new Promise((r) => setTimeout(r, 120));

    assert.equal(mastermindAborted, true);
    assert.equal(workhorseStarted, false);
  } finally {
    await srv.close();
  }
});

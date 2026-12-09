import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import type { EventPlanResult } from '../../../src/types/event';
import { createApiApp } from '../../app';
import type { AuthenticatedUser, AuthSessionProvider } from '../../middleware/auth.middleware';
import { PlanOwnershipError, type PlansRepository } from '../plans/plans.controller';
import type { AuthServiceDeps } from './auth.controller';

function makeMockAuthStore() {
  const users = new Map<string, { id: string; name: string; email: string; password: string }>();
  const tokens = new Map<string, AuthenticatedUser>();
  const refreshTokens = new Map<string, AuthenticatedUser>();
  let seq = 0;

  const authDeps: AuthServiceDeps = {
    async createUser({ name, email, password }) {
      if (users.has(email)) {
        return { ok: false, status: 409, error: 'An account with this email already exists.' };
      }
      seq += 1;
      const record = { id: `user-${seq}`, name, email, password };
      users.set(email, record);
      return { ok: true, user: { id: record.id, name: record.name, email: record.email } };
    },
    async signInWithPassword({ email, password }) {
      const record = users.get(email);
      if (!record || record.password !== password) {
        return { user: null, error: 'Invalid email or password.' };
      }
      const user: AuthenticatedUser = { id: record.id, name: record.name, email: record.email };
      const access = `access-${record.id}-${Date.now()}`;
      const refresh = `refresh-${record.id}-${Date.now()}`;
      tokens.set(access, user);
      refreshTokens.set(refresh, user);
      return {
        user,
        session: { access_token: access, refresh_token: refresh, expires_in: 3600 },
      };
    },
  };

  const authSessionProvider: AuthSessionProvider = {
    async getUser(accessToken) {
      return { user: tokens.get(accessToken) ?? null };
    },
    async refreshSession(refreshToken) {
      const user = refreshTokens.get(refreshToken);
      if (!user) return { user: null };
      const nextAccess = `access-refreshed-${user.id}-${Date.now()}`;
      tokens.set(nextAccess, user);
      return {
        user,
        session: { access_token: nextAccess, refresh_token: refreshToken, expires_in: 3600 },
      };
    },
  };

  return { authDeps, authSessionProvider, tokens };
}

function makeMockPlansRepo(): PlansRepository {
  const store = new Map<string, { userId: string; plan: EventPlanResult }>();
  return {
    async listByUser(userId) {
      return Array.from(store.values())
        .filter((row) => row.userId === userId)
        .map((row) => row.plan);
    },
    async upsertForUser(userId, plan) {
      const existing = store.get(plan.id);
      if (existing && existing.userId !== userId) {
        throw new PlanOwnershipError();
      }
      store.set(plan.id, { userId, plan });
      return plan;
    },
    async updateForUser(userId, planId, plan) {
      const existing = store.get(planId);
      if (!existing || existing.userId !== userId) return null;
      store.set(planId, { userId, plan });
      return plan;
    },
    async deleteForUser(userId, planId) {
      const existing = store.get(planId);
      if (!existing || existing.userId !== userId) return false;
      store.delete(planId);
      return true;
    },
  };
}

function extractCookies(setCookieHeaders: string[]): Record<string, string> {
  const jar: Record<string, string> = {};
  for (const header of setCookieHeaders) {
    const first = header.split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0) {
      jar[first.slice(0, eq).trim()] = first.slice(eq + 1).trim();
    }
  }
  return jar;
}

function cookieHeaderFromJar(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function makeSamplePlan(id: string): EventPlanResult {
  return {
    id,
    createdAt: '2026-12-09T08:00:00.000Z',
    source: 'ai-live',
    input: {
      title: 'Auth Ownership Event',
      eventType: 'Workshop',
      date: '2027-05-01',
      startTime: '09:00',
      endTime: '17:00',
      budget: 5000,
      currency: 'USD',
      guests: 40,
      venue: 'Room A',
      notes: '',
    },
    mastermind: {
      strategySummary: 'Plan summary',
      keyConstraints: ['Keep under $5,000'],
      budgetGuideline: '10% reserve',
      timingGuideline: 'No overlaps',
      tasks: [],
    },
    schedule: [],
    budget: [],
    checklist: [],
    riskReport: {
      verdict: 'Approved on First Pass',
      executiveSummary: 'Verified',
      revisionCount: 0,
      revisionHistory: [],
      findings: [],
      residualRisks: [],
    },
    validation: {
      budgetValid: true,
      totalAllocated: 0,
      budgetRemaining: 5000,
      budgetIssues: [],
      scheduleValid: true,
      scheduleIssues: [],
      checklistValid: true,
      checklistIssues: [],
    },
    activityLog: [],
  };
}

async function startAuthServer(options: Parameters<typeof createApiApp>[0] = {}) {
  const mock = makeMockAuthStore();
  const plansRepo = makeMockPlansRepo();
  const app = createApiApp({
    authDeps: mock.authDeps,
    authSessionProvider: mock.authSessionProvider,
    plansRepo,
    authRateLimit: false,
    rateLimit: false,
    ...options,
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    mock,
    close: () =>
      new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('Sign Up & Sign In: validation, duplicate 409, generic 401, HttpOnly cookies, /me & logout', async () => {
  const srv = await startAuthServer();
  try {
    // Validation errors (short name, bad email, weak password, mismatch)
    const badReg = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'A',
        email: 'not-an-email',
        password: 'weak',
        confirmPassword: 'other',
      }),
    });
    assert.equal(badReg.status, 400);
    const badJson = (await badReg.json()) as { fieldErrors: Record<string, string> };
    assert.ok(badJson.fieldErrors.name);
    assert.ok(badJson.fieldErrors.email);
    assert.ok(badJson.fieldErrors.password);
    assert.ok(badJson.fieldErrors.confirmPassword);

    // Valid registration
    const regRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dharmi Patel',
        email: '  Dharmi@Example.com ',
        password: 'Password123',
        confirmPassword: 'Password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const regCookies = regRes.headers.getSetCookie();
    assert.ok(regCookies.some((c) => c.includes('agent_trio_access_token=') && c.includes('HttpOnly')));
    const regBody = (await regRes.json()) as {
      success: boolean;
      data: { user: AuthenticatedUser; token?: string };
    };
    assert.equal(regBody.success, true);
    assert.equal(regBody.data.user.email, 'dharmi@example.com');
    assert.equal(regBody.data.token, undefined); // JWT never exposed in JSON!

    // Duplicate email -> 409
    const dupRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dharmi Patel',
        email: 'dharmi@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      }),
    });
    assert.equal(dupRes.status, 409);

    // Unknown email & wrong password return identical generic 401
    const unknownLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'Password123' }),
    });
    assert.equal(unknownLogin.status, 401);
    const wrongPwLogin = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'dharmi@example.com', password: 'WrongPassword1' }),
    });
    assert.equal(wrongPwLogin.status, 401);
    assert.equal(
      ((await unknownLogin.json()) as { error: string }).error,
      ((await wrongPwLogin.json()) as { error: string }).error
    );

    // Valid login sets HttpOnly cookie and restores via /api/auth/me
    const loginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'DHARMI@example.com', password: 'Password123' }),
    });
    assert.equal(loginRes.status, 200);
    const jar = extractCookies(loginRes.headers.getSetCookie());

    const meRes = await fetch(`${srv.baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieHeaderFromJar(jar) },
    });
    assert.equal(meRes.status, 200);
    const meBody = (await meRes.json()) as { data: { user: AuthenticatedUser } };
    assert.equal(meBody.data.user.email, 'dharmi@example.com');

    // Refresh rotation when access token is expired/invalidated
    srv.mock.tokens.delete(jar.agent_trio_access_token);
    const refreshedMe = await fetch(`${srv.baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieHeaderFromJar(jar) },
    });
    assert.equal(refreshedMe.status, 200);
    assert.ok(refreshedMe.headers.getSetCookie().some((c) => c.includes('agent_trio_access_token=')));

    // Logout clears cookies
    const logoutRes = await fetch(`${srv.baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    assert.ok(
      logoutRes.headers.getSetCookie().some((c) => c.includes('agent_trio_access_token=;') || c.includes('Expires=Thu, 01 Jan 1970'))
    );
  } finally {
    await srv.close();
  }
});

test('Protected routes reject unauthenticated/invalid tokens and enforce plan ownership', async () => {
  const srv = await startAuthServer();
  try {
    // Unauthenticated rejections
    for (const [method, path] of [
      ['GET', '/api/auth/me'],
      ['GET', '/api/plans'],
      ['POST', '/api/events/generate'],
      ['POST', '/api/events/generate/stream'],
    ] as const) {
      const res = await fetch(`${srv.baseUrl}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'POST' ? '{}' : undefined,
      });
      assert.equal(res.status, 401);
    }

    // Register User A and User B
    const regA = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'User A',
        email: 'a@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      }),
    });
    const jarA = extractCookies(regA.headers.getSetCookie());

    const regB = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'User B',
        email: 'b@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      }),
    });
    const jarB = extractCookies(regB.headers.getSetCookie());

    // User A saves a plan
    const planA = makeSamplePlan('plan-owned-by-a');
    const saveRes = await fetch(`${srv.baseUrl}/api/plans`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: srv.baseUrl,
        Cookie: cookieHeaderFromJar(jarA),
      },
      body: JSON.stringify(planA),
    });
    assert.equal(saveRes.status, 201);

    // User B lists plans -> empty, cannot update or delete User A's plan
    const listB = await fetch(`${srv.baseUrl}/api/plans`, {
      headers: { Cookie: cookieHeaderFromJar(jarB) },
    });
    assert.equal(listB.status, 200);
    assert.equal(((await listB.json()) as { data: EventPlanResult[] }).data.length, 0);

    const patchB = await fetch(`${srv.baseUrl}/api/plans/${planA.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Origin: srv.baseUrl,
        Cookie: cookieHeaderFromJar(jarB),
      },
      body: JSON.stringify(planA),
    });
    assert.equal(patchB.status, 404);

    const delB = await fetch(`${srv.baseUrl}/api/plans/${planA.id}`, {
      method: 'DELETE',
      headers: { Origin: srv.baseUrl, Cookie: cookieHeaderFromJar(jarB) },
    });
    assert.equal(delB.status, 404);

    // IDOR prevention: User B cannot hijack User A's plan via POST /api/plans with User A's plan.id
    const hijackRes = await fetch(`${srv.baseUrl}/api/plans`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: srv.baseUrl,
        Cookie: cookieHeaderFromJar(jarB),
      },
      body: JSON.stringify(planA),
    });
    assert.equal(hijackRes.status, 403);

    // Verify User A still owns the plan and can update and delete it
    const listA = await fetch(`${srv.baseUrl}/api/plans`, {
      headers: { Cookie: cookieHeaderFromJar(jarA) },
    });
    assert.equal(listA.status, 200);
    assert.equal(((await listA.json()) as { data: EventPlanResult[] }).data.length, 1);

    // Mismatched PATCH ID and invalid plan ID return 400
    const mismatchPatch = await fetch(`${srv.baseUrl}/api/plans/${planA.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Origin: srv.baseUrl,
        Cookie: cookieHeaderFromJar(jarA),
      },
      body: JSON.stringify({ ...planA, id: 'different-id' }),
    });
    assert.equal(mismatchPatch.status, 400);

    const invalidPayload = await fetch(`${srv.baseUrl}/api/plans`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: srv.baseUrl,
        Cookie: cookieHeaderFromJar(jarA),
      },
      body: JSON.stringify({ ...planA, source: 'sample' }),
    });
    assert.equal(invalidPayload.status, 400);

    const validPatch = await fetch(`${srv.baseUrl}/api/plans/${planA.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Origin: srv.baseUrl,
        Cookie: cookieHeaderFromJar(jarA),
      },
      body: JSON.stringify(planA),
    });
    assert.equal(validPatch.status, 200);

    const validDelete = await fetch(`${srv.baseUrl}/api/plans/${planA.id}`, {
      method: 'DELETE',
      headers: { Origin: srv.baseUrl, Cookie: cookieHeaderFromJar(jarA) },
    });
    assert.equal(validDelete.status, 200);

    // Security headers and CSP are present, and X-Powered-By is disabled
    assert.ok(listA.headers.get('content-security-policy')?.includes("default-src 'self'"));
    assert.equal(listA.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(listA.headers.get('x-frame-options'), 'DENY');
    assert.equal(listA.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(listA.headers.get('cross-origin-opener-policy'), 'same-origin');
    assert.equal(listA.headers.get('x-powered-by'), null);
  } finally {
    await srv.close();
  }
});

test('Auth rate limiting (429) and CSRF origin protection (403) are enforced', async () => {
  const srv = await startAuthServer({
    authRateLimit: { windowMs: 60_000, maxRequests: 2 },
    cors: { allowedOrigins: ['https://app.example.com'] },
  });
  try {
    // Cross-origin CSRF rejection
    const csrfBlocked = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example.com',
      },
      body: JSON.stringify({ email: 'x@example.com', password: 'Password123' }),
    });
    assert.equal(csrfBlocked.status, 403);

    // Rate limit 1 & 2 -> 401, 3rd -> 429
    for (let i = 0; i < 2; i++) {
      const r = await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://app.example.com',
        },
        body: JSON.stringify({ email: 'x@example.com', password: 'Password123' }),
      });
      assert.equal(r.status, 401);
    }

    const limited = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://app.example.com',
      },
      body: JSON.stringify({ email: 'x@example.com', password: 'Password123' }),
    });
    assert.equal(limited.status, 429);
  } finally {
    await srv.close();
  }
});

test('CSRF rejects originless cookie mutations, allows Sec-Fetch-Site same-origin and Bearer requests', async () => {
  const srv = await startAuthServer();
  try {
    const reg = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'CSRF Tester',
        email: 'csrf@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      }),
    });
    const jar = extractCookies(reg.headers.getSetCookie());
    const plan = makeSamplePlan('csrf-plan-1');

    // Cookie-authenticated POST with NO Origin, NO Referer, NO Sec-Fetch-Site -> 403 CSRF_FORBIDDEN
    const originlessRes = await fetch(`${srv.baseUrl}/api/plans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeaderFromJar(jar) },
      body: JSON.stringify(plan),
    });
    assert.equal(originlessRes.status, 403);

    // Cookie-authenticated POST with Sec-Fetch-Site: same-site -> 403 CSRF_FORBIDDEN
    const sameSiteRes = await fetch(`${srv.baseUrl}/api/plans`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeaderFromJar(jar),
        'Sec-Fetch-Site': 'same-site',
      },
      body: JSON.stringify(plan),
    });
    assert.equal(sameSiteRes.status, 403);

    // Cookie-authenticated POST with Sec-Fetch-Site: same-origin -> allowed (201)
    const sameOriginRes = await fetch(`${srv.baseUrl}/api/plans`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeaderFromJar(jar),
        'Sec-Fetch-Site': 'same-origin',
      },
      body: JSON.stringify(plan),
    });
    assert.equal(sameOriginRes.status, 201);

    // Non-browser Bearer request without Origin/Referer passes CSRF (reaches auth middleware -> 401)
    const bearerRes = await fetch(`${srv.baseUrl}/api/plans`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test-non-browser-token',
      },
      body: JSON.stringify(plan),
    });
    assert.equal(bearerRes.status, 401);
  } finally {
    await srv.close();
  }
});

test('Auth middleware handles invalid tokens, provider errors, and DB repository failures cleanly', async () => {
  const throwingSessionProvider: AuthSessionProvider = {
    async getUser() {
      throw new Error('Supabase network outage');
    },
  };
  const failingRepo: PlansRepository = {
    async listByUser() {
      throw new Error('DB_INTERNAL_CONNECTION_DETAILS');
    },
    async upsertForUser() {
      throw new Error('DB_INTERNAL_CONNECTION_DETAILS');
    },
    async updateForUser() {
      throw new Error('DB_INTERNAL_CONNECTION_DETAILS');
    },
    async deleteForUser() {
      throw new Error('DB_INTERNAL_CONNECTION_DETAILS');
    },
  };

  const errSrv = await startAuthServer({
    authSessionProvider: throwingSessionProvider,
    plansRepo: failingRepo,
  });
  try {
    const expiredRes = await fetch(`${errSrv.baseUrl}/api/auth/me`, {
      headers: { Cookie: 'agent_trio_access_token=bad-token' },
    });
    assert.equal(expiredRes.status, 401);
    const expiredJson = (await expiredRes.json()) as { code: string };
    assert.equal(expiredJson.code, 'SESSION_EXPIRED');
  } finally {
    await errSrv.close();
  }

  // Test repository failure does not leak internal DB error string
  const repoFailSrv = await startAuthServer({ plansRepo: failingRepo });
  try {
    const reg = await fetch(`${repoFailSrv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'DB Tester',
        email: 'db@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
      }),
    });
    const jar = extractCookies(reg.headers.getSetCookie());
    const listFail = await fetch(`${repoFailSrv.baseUrl}/api/plans`, {
      headers: { Cookie: cookieHeaderFromJar(jar) },
    });
    assert.equal(listFail.status, 500);
    const listJson = (await listFail.json()) as { error: string };
    assert.equal(listJson.error, 'Failed to load saved plans.');
    assert.equal(listJson.error.includes('DB_INTERNAL'), false);
  } finally {
    await repoFailSrv.close();
  }
});

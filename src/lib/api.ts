import type { EventInput, EventPlanResult, StreamEvent } from '../types/event';
import { formatDateLong, formatMoney } from './format';
import { isValidEventPlanResult } from './planIntegrity';

const STORAGE_KEY_PREFIX = 'agent_trio_saved_plans_v1';
const API_BASE = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL ?? '').replace(
  /\/+$/,
  ''
);

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${normalized}` : normalized;
}

function getStorageKey(userId?: string): string {
  return userId ? `${STORAGE_KEY_PREFIX}_${userId}` : STORAGE_KEY_PREFIX;
}

export function loadSavedPlans(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
  userId?: string
): EventPlanResult[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is EventPlanResult =>
        isValidEventPlanResult(item) && item.source === 'ai-live'
    );
  } catch {
    return [];
  }
}

export function persistSavedPlans(
  plans: EventPlanResult[],
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
  userId?: string
): { ok: boolean; error?: string } {
  if (!storage) {
    return { ok: false, error: 'Browser storage is unavailable.' };
  }
  try {
    const userPlans = plans.filter(
      (item) => isValidEventPlanResult(item) && item.source === 'ai-live'
    );
    storage.setItem(getStorageKey(userId), JSON.stringify(userPlans));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save plans to browser storage.',
    };
  }
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    code?: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  let body: Record<string, unknown> | null = null;
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }

  if (!response.ok) {
    const fieldErrors =
      body?.fieldErrors && typeof body.fieldErrors === 'object'
        ? (body.fieldErrors as Record<string, string>)
        : undefined;
    const message =
      (typeof body?.error === 'string' && body.error) ||
      (fieldErrors ? Object.values(fieldErrors).join(' ') : '') ||
      `Request failed with status ${response.status}`;
    throw new ApiError(
      message,
      response.status,
      typeof body?.code === 'string' ? body.code : undefined,
      fieldErrors
    );
  }

  return body as T;
}

export const authApi = {
  register(payload: { name: string; email: string; password: string; confirmPassword: string }) {
    return requestJson<{ success: true; data: { user: AuthUser } }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return requestJson<{ success: true; data: { user: AuthUser } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return requestJson<{ success: true }>('/api/auth/logout', {
      method: 'POST',
    });
  },
  me() {
    return requestJson<{ success: true; data: { user: AuthUser } }>('/api/auth/me', {
      method: 'GET',
    });
  },
};

export const plansApi = {
  list() {
    return requestJson<{ success: true; data: EventPlanResult[] }>('/api/plans', {
      method: 'GET',
    });
  },
  save(plan: EventPlanResult) {
    return requestJson<{ success: true; data: EventPlanResult }>('/api/plans', {
      method: 'POST',
      body: JSON.stringify(plan),
    });
  },
  update(plan: EventPlanResult) {
    return requestJson<{ success: true; data: EventPlanResult }>(`/api/plans/${plan.id}`, {
      method: 'PATCH',
      body: JSON.stringify(plan),
    });
  },
  remove(planId: string) {
    return requestJson<{ success: true }>(`/api/plans/${planId}`, {
      method: 'DELETE',
    });
  },
};

function parseSseChunk(chunk: string): StreamEvent | null {
  const lines = chunk
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim());

  if (lines.length === 0) return null;
  const jsonStr = lines.join('');
  try {
    const parsed: unknown = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object' || !('type' in parsed)) {
      return null;
    }
    const event = parsed as StreamEvent;
    if (event.type === 'complete' && !isValidEventPlanResult(event.result)) {
      return {
        type: 'error',
        code: 'MALFORMED_RESULT',
        message: 'Server returned an incomplete event plan payload.',
      };
    }
    return event;
  } catch {
    return null;
  }
}

export async function streamGenerateEventPlan(
  input: EventInput,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch(apiUrl('/api/events/generate/stream'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    let code: string | undefined;
    try {
      const errBody = await response.json();
      code = errBody?.code;
      if (errBody?.fieldErrors) {
        message = Object.values(errBody.fieldErrors).join(' ');
      } else if (errBody?.error) {
        message = errBody.error;
      }
    } catch {
      // keep fallback message
    }
    throw new ApiError(message, response.status, code);
  }

  if (!response.body) {
    throw new Error('Server did not return a readable event stream.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedTerminalEvent = false;

  const dispatchChunk = (chunk: string) => {
    const parsed = parseSseChunk(chunk);
    if (!parsed) return;
    if (parsed.type === 'complete' || parsed.type === 'error') {
      receivedTerminalEvent = true;
    }
    onEvent(parsed);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      dispatchChunk(chunk);
    }
  }

  if (buffer.trim()) {
    dispatchChunk(buffer);
  }

  if (!receivedTerminalEvent && !signal?.aborted) {
    throw new Error('Event stream ended unexpectedly before receiving the final plan.');
  }
}

export function buildPlanMarkdown(plan: EventPlanResult): string {
  const { input, schedule, budget, checklist, riskReport } = plan;
  const totalBudget = budget.reduce((s, b) => s + b.allocated, 0);
  const verdictDisplay = plan.editedSinceAudit
    ? `${riskReport.verdict} (Modified locally — Re-audit required)`
    : riskReport.verdict;

  const lines: string[] = [
    `# ${input.title}`,
    `${input.eventType} · ${formatDateLong(input.date)} · ${input.startTime}–${input.endTime} · ${input.guests} guests · Budget: ${formatMoney(input.budget, input.currency)}`,
    input.venue ? `Venue: ${input.venue}` : '',
    plan.source === 'sample' ? '> SAMPLE DATA — DEMONSTRATION ONLY' : '',
    '',
    '## Executive Strategy (Mastermind)',
    plan.mastermind.strategySummary,
    '',
    '## Schedule',
    '| Time | Session | Phase | Location | Owner |',
    '| --- | --- | --- | --- | --- |',
    ...schedule.map(
      (s) => `| ${s.startTime}–${s.endTime} | ${s.title} | ${s.phase} | ${s.location} | ${s.owner} |`
    ),
    '',
    `## Budget Breakdown (AI-GENERATED ESTIMATES · Allocated: ${formatMoney(totalBudget, input.currency)} / ${formatMoney(input.budget, input.currency)})`,
    '| Category | Allocated | Scope | Priority |',
    '| --- | ---: | --- | --- |',
    ...budget.map(
      (b) =>
        `| ${b.category} | ${formatMoney(b.allocated, input.currency)} | ${b.vendorOrScope} | ${b.priority} |`
    ),
    '',
    '## Operational Checklist',
    ...checklist.map(
      (c) => `- [${c.completed ? 'x' : ' '}] **${c.dueWindow}** (${c.category} · ${c.owner}): ${c.task}`
    ),
    '',
    `## Devil's Advocate Audit (${verdictDisplay})`,
    riskReport.executiveSummary,
    '',
    ...riskReport.findings.map(
      (f) => `- **${f.severity} · ${f.area} — ${f.title}** (${f.status}): ${f.fixApplied || f.recommendedFix}`
    ),
  ];

  return lines.filter((line) => line !== undefined).join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildBudgetCsv(plan: EventPlanResult): string {
  const header = ['Category', 'Allocated (Estimate)', 'Currency', 'Priority', 'Vendor / Scope', 'Notes'];
  const escapeCsv = (val: string | number) => {
    const str = String(val);
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = plan.budget.map((b) =>
    [b.category, b.allocated, plan.input.currency, b.priority, b.vendorOrScope, b.notes]
      .map(escapeCsv)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

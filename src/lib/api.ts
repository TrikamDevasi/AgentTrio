import type { EventInput, EventPlanResult, StreamEvent } from '../types/event';
import { formatDateLong, formatMoney } from './format';
import { SAMPLE_PLANS } from './samplePlans';

const STORAGE_KEY = 'agent_trio_saved_plans_v1';
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${normalized}` : normalized;
}

export function loadSavedPlans(): EventPlanResult[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return SAMPLE_PLANS;
    }
    const parsed = JSON.parse(raw) as EventPlanResult[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return SAMPLE_PLANS;
    }
    return parsed;
  } catch {
    return SAMPLE_PLANS;
  }
}

export function persistSavedPlans(plans: EventPlanResult[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function streamGenerateEventPlan(
  input: EventInput,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch(apiUrl('/api/events/generate/stream'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const errBody = await response.json();
      if (errBody?.fieldErrors) {
        message = Object.values(errBody.fieldErrors).join(' ');
      } else if (errBody?.error) {
        message = errBody.error;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }

  if (!response.body) {
    throw new Error('Server did not return a readable event stream.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const lines = chunk
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim());

      if (lines.length === 0) continue;
      const jsonStr = lines.join('');
      try {
        const parsed = JSON.parse(jsonStr) as StreamEvent;
        onEvent(parsed);
      } catch {
        // Skip malformed chunk
      }
    }
  }
}

export function buildPlanMarkdown(plan: EventPlanResult): string {
  const { input, schedule, budget, checklist, riskReport } = plan;
  const totalBudget = budget.reduce((s, b) => s + b.allocated, 0);

  const lines: string[] = [
    `# ${input.title}`,
    `${input.eventType} · ${formatDateLong(input.date)} · ${input.startTime}–${input.endTime} · ${input.guests} guests · Budget: ${formatMoney(input.budget, input.currency)}`,
    input.venue ? `Venue: ${input.venue}` : '',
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
    `## Budget Breakdown (Allocated: ${formatMoney(totalBudget, input.currency)} / ${formatMoney(input.budget, input.currency)})`,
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
    `## Devil's Advocate Audit (${riskReport.verdict})`,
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
  const header = ['Category', 'Allocated', 'Currency', 'Priority', 'Vendor / Scope', 'Notes'];
  const escapeCsv = (val: string | number) => `"${String(val).replaceAll('"', '""')}"`;
  const rows = plan.budget.map((b) =>
    [b.category, b.allocated, plan.input.currency, b.priority, b.vendorOrScope, b.notes]
      .map(escapeCsv)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

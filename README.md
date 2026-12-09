# Agent Trio — AI Event Planner

> Three intelligent agents. One event plan you can trust.

---

## 1. Project Overview

Organising an event—whether a college fest, hands-on workshop, birthday dinner, or conference—requires coordinating four interdependent pieces simultaneously:

- **Schedule planning:** Ordering setup, arrival, sessions, breaks, and teardown without timing clashes.
- **Budget allocation:** Dividing constrained funds across categories without overspending or omitting a reserve.
- **Task management:** Tracking pre-event deadlines and day-of ownership so critical preparation items are not forgotten.
- **Risk identification:** Catching bottlenecks, timing crunches, and operational blind spots before event day.

A single AI prompt can draft a plausible-looking plan quickly, yet frequently misses arithmetic errors, overlapping time windows, unrealistic meal breaks, or missing safety tasks. **Agent Trio** separates planning into three specialized agents—**Mastermind**, **Workhorse**, and **Devil's Advocate**—backed by deterministic TypeScript validators and a bounded revision + Round 2 re-audit loop.

---

## 2. Problem Statement

Given four core user constraints (along with optional timing window, currency, venue, and requirement notes):

- **Event Type** (`College Fest`, `Workshop`, `Birthday Party`, `Tech Conference`, `Corporate Retreat`, `Community Meetup`)
- **Event Date** (valid future or current calendar date in `YYYY-MM-DD`)
- **Budget** (`50` to `10,000,000` in `USD`, `INR`, `EUR`, or `GBP`)
- **Number of Guests** (`2` to `50,000`)

The three agents collaborate to produce:

1. **Event Schedule** (chronological 24-hour blocks with durations, phases, locations, and owners)
2. **Budget Breakdown** (categorized allocations, percentages, priority tiers, and contingency reserve)
3. **Actionable Checklist** (deduplicated pre-event and day-of tasks with priorities and assigned owners)
4. **Devil's Advocate Audit Report** (executive verdict, revision impact metrics, per-finding resolution status, and residual day-of risks)

---

## 3. Meet the Three Agents

### Mastermind (`server/agents/mastermind/`)
Lead Event Architect. Analyzes the brief, derives per-guest budget and transition constraints, defines budget and timing guidelines, and decomposes work into prioritized (`HIGH`, `MEDIUM`, `LOW`) tasks across `schedule`, `budget`, `checklist`, and `logistics`. Post-generation validation rejects empty or malformed task breakdowns before Workhorse starts.

### Workhorse (`server/agents/workhorse/`)
Operations & Execution Planner. Consumes Mastermind's blueprint to produce the concrete event schedule (`durationMinutes` matched to `startTime`–`endTime`), budget allocations (`percentage` shares summing within budget plus Contingency Reserve), and operational checklist. When Devil's Advocate rejects a draft, Workhorse receives the exact Round 1 findings and validator errors to produce a revised plan.

### Devil's Advocate (`server/agents/devils-advocate/`)
Skeptical Risk & Quality Auditor. Audits Workhorse's draft alongside deterministic budget, schedule, and checklist validators, flags overspending, clashes, bottlenecks, and missing essentials, sends blocking issues back to Workhorse, and conducts an independent **Round 2 re-audit** against prior findings and updated validator checks before determining the final verdict.

---

## 4. Agent Collaboration Architecture

```mermaid
flowchart TD
    A[User Event Input] --> B[Mastermind]
    B --> C[Workhorse Draft]
    C --> D[Deterministic Validators]
    D --> E[Devil's Advocate Round 1]
    E -->|No Blocking Issues & Validators Pass| F[Approved on First Pass / with Advisories]
    E -->|Revision Required| G[Workhorse Revision]
    G --> H[Validators Re-run]
    H --> I[Devil's Advocate Round 2]
    I -->|Verified & Validators Pass| J[Approved after Revision]
    I -->|Blocking Issues or Validator Failures Remain| K[Unresolved Issues]
```

---

## 5. Features

- **Structured Event Brief Builder:** Validates event type, real calendar dates (leap-year and past-date checks), time windows, currency (`USD`, `INR`, `EUR`, `GBP`), budget limits, and guest count, with quick-fill presets.
- **Real-Time Multi-Agent Pipeline Monitor:** Streams stage transitions, per-agent states (`Standby`, `Working`, `Auditing`, `Revising`, `Verified`, `Blocked`), Mastermind blueprint previews, revision metrics, and timestamped activity logs via Server-Sent Events (SSE).
- **Interactive Schedule Ledger:** Phase filters, search, custom session addition, duration display, and live overlap detection.
- **Interactive Budget Ledger:** Inline allocation updates, new line-item creation, cost-per-guest calculation, utilization bar, and budget overrun alerts.
- **Interactive Checklist:** Category filters, search, priority/due-window metadata, and completion toggles with live progress tracking.
- **Transparent Audit Report:** Displays `Approved on First Pass`, `Approved with Advisories`, `Approved after Revision`, `Needs Revision`, or `Unresolved Issues` with per-finding status (`RESOLVED`, `UNRESOLVED`, `OPEN`, `ADVISORY`) and residual risk playbooks.
- **Plan Persistence & Exports:** Browser `localStorage` gallery of generated and sample plans, plus Markdown (`.md`) and Budget `.csv` file downloads.

---

## 6. Technology Stack

Verified directly against `package.json`:

- **Frontend:** React `19.0.1`, Vite `8.3.0`, TypeScript `7.0.2`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`), Motion `12.23.24`, Lucide React `0.546.0`
- **Backend:** Node.js, Express `4.21.2`, `@google/genai` `3.8.0` (structured JSON output via `@google/genai` `Type` schemas), `dotenv` `17.2.3`
- **Build & Tooling:** `esbuild` `0.25.0` (bundles `server.ts` to `dist/server.mjs`), `tsx` `4.21.0`, Node.js built-in test runner (`node:test` / `node:assert/strict`)

---

## 7. Project Architecture

```text
├── src/
│   ├── components/
│   │   ├── agents/         # AgentActivity, AgentCard, AgentProgress
│   │   ├── event/          # EventDetails, EventForm, EventTypeSelector
│   │   ├── layout/         # TopBar
│   │   ├── plan/           # BudgetBreakdown, EventChecklist, EventSchedule, RiskReport
│   │   ├── ui/             # Shared primitives
│   │   └── views/          # OverviewView, SavedPlansView
│   ├── hooks/              # useGenerateEvent (SSE client + AbortController)
│   ├── lib/                # api.ts, format.ts, motion.ts, samplePlans.ts, validation.ts
│   ├── types/              # Shared EventInput, Agent, Plan, and StreamEvent types
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── server/
│   ├── agents/
│   │   ├── mastermind/     # mastermind.{agent,prompt,schema}.ts
│   │   ├── workhorse/      # workhorse.{agent,prompt,schema}.ts
│   │   └── devils-advocate/# devils-advocate.{agent,prompt,schema}.ts
│   ├── config/             # env.ts (PORT, GEMINI_MODEL, CORS_ORIGIN validation)
│   ├── middleware/         # cors, rate-limit, error, not-found middlewares
│   ├── modules/events/     # events.{validation,service,controller,routes,api.test}.ts
│   ├── orchestration/      # event-orchestrator.ts & event-orchestrator.test.ts
│   ├── utils/              # gemini.ts (structured JSON + AbortSignal) & logger.ts
│   └── validators/         # {budget,schedule,checklist}.validator.ts & validators.test.ts
├── public/                 # Static image assets
├── server.ts               # Express + Vite (dev) / dist static SPA (prod) entrypoint
├── render.yaml             # Single-service Render Web Service configuration
├── .env.example            # Environment variable placeholders
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 8. Installation

- **Supported Runtime:** Node.js `>=22.12.0` (required by `@google/genai` `>=22.0.0` and `vite` `^20.19.0 || >=22.12.0`)
- **Canonical Package Manager:** `npm` (locked via `package-lock.json`)

```bash
git clone https://github.com/TrikamDevasi/AgentTrio.git
cd AgentTrio
npm ci
```

For local interactive development you can also use `npm install`.

---

## 9. Environment Configuration

Copy `.env.example` to `.env` before running locally (`.env` is ignored by Git and must never be committed):

| Variable | Required | Default | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes (for live AI runs) | `""` | Server-side Google Gemini API key. Never exposed to browser clients. |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | Supported `@google/genai` model ID read from `process.env.GEMINI_MODEL`. |
| `PORT` | No | `3000` | HTTP port bound on `0.0.0.0`. |
| `NODE_ENV` | No | `development` | Set to `production` when serving compiled `dist/` assets. |
| `CORS_ORIGIN` | No | `""` | Comma-separated allowed browser origins when frontend & backend are hosted separately. Leave blank for same-origin hosting. |
| `VITE_API_BASE_URL` | No | `""` | Optional API origin prefix for decoupled Vite frontend builds. |

---

## 10. Development Commands

All scripts verified in `package.json`:

- `npm run dev` — Starts `tsx server.ts` with Express API routes and Vite dev middleware.
- `npm test` — Runs `tsx --test` across validator, orchestrator, and API/SSE test suites.
- `npm run lint` — Runs `tsc --noEmit` across frontend and backend TypeScript sources.
- `npm run build:frontend` — Compiles only the Vite frontend client into `dist/` (used by static frontend hosts such as Vercel).
- `npm run build` — Compiles the Vite client into `dist/` and bundles `server.ts` into `dist/server.mjs` via `esbuild`.
- `npm start` — Starts the compiled production server (`node dist/server.mjs`) serving `/api/*` and `dist/index.html`.
- `npm run preview` — Runs `vite preview` for frontend bundle preview.
- `npm run clean` — Cross-platform cleanup removing `dist/` and legacy `server.js`.

---

## 11. Agent Workflow

1. **Initial Planning (Mastermind):** Generates strategy summary, budget/timing guidelines, operational constraints, and prioritized tasks (`HIGH` / `MEDIUM` / `LOW`).
2. **Plan Execution (Workhorse Draft):** Translates Mastermind's blueprint into chronological schedule blocks, budget categories, and an operational checklist.
3. **Deterministic Validation:** Programmatic validators check budget caps, contingency reserves, percentage consistency, `HH:MM` overlaps, `durationMinutes` math, contextual guest meal durations, duplicate checklist items, ownership, and safety readiness.
4. **Risk Audit (Devil's Advocate Round 1):** Evaluates the draft and deterministic validator output; passes plans cleanly or sends Critical/Warning/validator defects back.
5. **Revision Process (Bounded `MAX_REVISION_ROUNDS = 1`):** Workhorse revises the plan using actual Round 1 findings and validator messages; deterministic validators re-run immediately on the revised plan.
6. **Round 2 Re-Audit & Final Verdict:** Devil's Advocate inspects the revised plan against Round 1 findings (`priorFindings`) and Round 2 validator output. `'Approved after Revision'` is issued **only** when deterministic validators pass, `needsRevision` is `false`, and no Critical/Warning issues remain unresolved; otherwise the result is returned honestly as `'Unresolved Issues'`.

---

## 12. API Documentation

### `GET /api/health`
Returns server readiness and model configuration without exposing secrets:
```json
{
  "status": "ok",
  "hasGeminiKey": true,
  "model": "gemini-4-hydrogen"
}
```

### `POST /api/events/generate`
Validates an `EventInput` JSON payload, executes the orchestration pipeline synchronously, and returns:
- `200 OK`: `{ "data": EventPlanResult }`
- `400 Bad Request`: `{ "error": "Validation failed", "fieldErrors": { ... } }`
- `429 Too Many Requests`: `{ "error": "...", "code": "RATE_LIMITED" }` (10 requests / 60s per IP)
- `499 Client Closed Request`: `{ "error": "Request cancelled by client", "code": "REQUEST_CANCELLED" }`
- `503 Service Unavailable`: Missing/placeholder `GEMINI_API_KEY` (`MISSING_API_KEY`)

### `POST /api/events/generate/stream`
Validates `EventInput` (`400` JSON on invalid input; `429` when rate-limited) and opens a `text/event-stream` response emitting JSON SSE frames (`data: <StreamEvent>\n\n`):
- `{ "type": "stage", "stage": ..., "agentStatuses": ... }`
- `{ "type": "activity", "entry": AgentActivityEntry }`
- `{ "type": "mastermind", "data": MastermindPlan }`
- `{ "type": "revision_update", "record": RevisionRecord }`
- `{ "type": "complete", "result": EventPlanResult }`
- `{ "type": "error", "message": ..., "code": ... }`

Closing the client connection triggers `AbortController.abort()` in the Express controller, propagating `AbortSignal` to active Gemini requests and halting downstream agents.

---

## 13. Testing

Run the automated test suite:

```bash
npm test
```

Current verified offline test suite (`18/18` passing via mocked agent dependencies and ephemeral HTTP servers):
- `server/validators/validators.test.ts` (8 tests): Budget math/floating-point/contingency checks, schedule overlap/`durationMinutes`/contextual meal duration checks, checklist uniqueness/ownership/safety checks, calendar/leap-year/past-date validation, input bounds, and Mastermind breakdown validation.
- `server/orchestration/event-orchestrator.test.ts` (6 tests): Sequential Mastermind → Workhorse → Devil's Advocate handoffs, Round 2 re-audit invocation, `'Approved after Revision'`, blocking budget/schedule/Round 2 failures yielding `'Unresolved Issues'` without false resolution, `MAX_REVISION_ROUNDS = 1` enforcement, error handling, `AbortSignal` cancellation, and first-pass approval.
- `server/modules/events/events.api.test.ts` (4 tests): `/api/health`, `400` input/date/bounds validation, `429` rate limiting, `CORS_ORIGIN` preflight enforcement, full SSE revision stream sequence, SSE error propagation, and client disconnect abort propagation.

**Note:** End-to-end live Gemini API calls require outbound network access and a valid `GEMINI_API_KEY`; live Gemini calls were not executed in the offline sandbox environment.

---

## 14. Deployment

Agent Trio is structured for single-service Node.js deployment where Express serves both `/api/*` and the compiled Vite SPA (`dist/`).

A Render Web Service manifest is provided in `render.yaml`:
- **Build Command:** `npm install && npm run build`
- **Start Command:** `NODE_ENV=production npm start`
- **Health Check Path:** `/api/health`
- **Required Dashboard Secret:** `GEMINI_API_KEY`
- **Optional Variables:** `GEMINI_MODEL=gemini-4-hydrogen`, `CORS_ORIGIN` (leave empty for same-origin single-service deployment)

No live cloud URL is claimed in this repository until deployed by the maintainer.

---

## 15. Limitations

- **Bounded Revision Limit:** Workhorse executes at most one revision pass (`MAX_REVISION_ROUNDS = 1`); if Round 2 still finds issues, the plan is marked `Unresolved Issues` for user review rather than looping indefinitely.
- **Browser Storage Persistence:** Saved event plans persist in browser `localStorage` rather than a server-side database.
- **In-Memory Rate Limiter:** Request throttling operates per Node.js process in memory rather than via shared Redis state.
- **Live Cloud / Live AI Verification:** Production build and startup were verified locally, while live external Render deployment and live Gemini API execution remain to be run by the maintainer with credentials.

---

## 16. Future Improvements

- Add database-backed persistence and shareable plan links.
- Support live browser verification runs against Gemini models during CI/staging checks.
- Add multi-round configurable revision limits or targeted partial-section regeneration.

---

## 17. License

No license has been selected yet. All rights reserved by the repository author until an explicit license file is added.

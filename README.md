# Agent Trio — AI Event Planner

> Three intelligent agents. One event plan you can trust.

- **Live Website URL:** https://agenttrio.vercel.app/
- **Public Repository URL:** https://github.com/TrikamDevasi/AgentTrio

---

## 1. Project Overview

Organising an event—whether a college fest, hands-on workshop, birthday party, tech conference, corporate retreat, or community meetup—requires coordinating four interdependent pieces simultaneously:

- **Schedule planning:** Ordering setup, arrival, program sessions, catering breaks, and wrap-up without timing clashes.
- **Budget allocation:** Dividing constrained funds across categories without overspending or omitting a contingency reserve.
- **Task management:** Tracking pre-event deadlines and day-of ownership so critical operational items are not forgotten.
- **Risk identification:** Catching bottlenecks, timing crunches, and operational blind spots before event day.

A single AI prompt can draft a plausible-looking plan quickly, yet frequently produces arithmetic errors, overlapping time blocks, unrealistic meal windows, or missing safety tasks. **Agent Trio** separates planning into three specialized agents—**Mastermind**, **Workhorse**, and **Devil's Advocate**—backed by deterministic TypeScript validators and a bounded revision plus Round 2 re-audit loop.

---

## 2. Selected Challenge Vertical

- **Implemented Domain Vertical:** Multi-Agent Event Planning & Production Operations (`Agent Trio`).
- **Verification Note:** No official challenge catalog, vertical taxonomy list, or category-to-tier mapping file is present inside this repository workspace. Rather than inventing an external catalog label, this submission documents the implemented problem domain directly and preserves the existing Agent Trio problem statement.

---

## 3. Target User Persona

- **Primary Persona:** Event organizers, campus fest coordinators, workshop/conference hosts, and community or corporate event planners who manage real headcount, tight budgets, and fixed run-of-show windows without a dedicated full-time production agency.
- **User's Practical Problem:** Organizers need a realistic, clash-free schedule, an accurate category budget within a hard cap, and an owner-assigned readiness checklist—while knowing which risks remain unresolved instead of trusting unchecked AI output.
- **Required Assistant Behaviour:** Separate strategic decomposition, execution drafting, and adversarial risk auditing; enforce deterministic math/overlap/checklist checks in code; revise blocking defects once; and never grant approval when deterministic checks or Round 2 audit criteria fail.

---

## 4. Problem Statement

Given core user constraints (Event Type, Event Date, Budget & Currency, Guest Count, plus optional Start/End Time Window, Venue, and Special Notes):

- **Event Type:** `College Fest`, `Workshop`, `Birthday Party`, `Tech Conference`, `Corporate Retreat`, or `Community Meetup`
- **Event Date:** Valid current or future calendar date (`YYYY-MM-DD`, including leap-year validation)
- **Budget:** `50` to `10,000,000` in `USD`, `INR`, `EUR`, or `GBP`
- **Number of Guests:** `2` to `50,000`

The three agents collaborate to produce:

1. **Event Schedule** (chronological 24-hour blocks with durations, phases, locations, and owners)
2. **Budget Breakdown** (categorized allocations, percentages, priority tiers, and contingency reserve)
3. **Actionable Checklist** (deduplicated pre-event and day-of tasks with priorities and assigned owners)
4. **Devil's Advocate Audit Report** (executive verdict, revision impact metrics, per-finding resolution status, and residual day-of risks)

---

## 5. Approach and Decision-Making Logic

Agent Trio combines structured LLM generation (`@google/genai` JSON schemas) with deterministic verification gates so AI output cannot self-certify invalid plans:

1. **Prompt Injection Framing (`server/utils/prompt-safety.ts`):** User-supplied `title`, `venue`, and `notes` are stripped of control characters, guarded against closing-tag breakouts, and wrapped inside `<untrusted_user_brief>` delimiters with explicit system rules treating brief text strictly as untrusted data.
2. **Deterministic Gatekeeping:** Every Workhorse draft and revision is checked by programmatic validators (`validateBudget`, `validateSchedule`, `validateChecklist`) before and during Devil's Advocate audits.
3. **Bounded Revision Policy (`MAX_REVISION_ROUNDS = 1`):** If Round 1 finds Critical/Warning issues, `needsRevision === true`, or any deterministic validator error, Workhorse executes one targeted revision pass.
4. **Independent Round 2 Verification:** Devil's Advocate re-audits the revised plan against Round 1 findings (`priorFindings`) and post-revision validator results. `'Approved after Revision'` is granted **only** when all deterministic validators pass, `needsRevision` is `false`, and no Critical/Warning finding remains unresolved; otherwise the verdict is `'Unresolved Issues'`.
5. **Local Edit Revalidation (`src/lib/planIntegrity.ts`):** Manual edits in Command Centre re-run client-side deterministic checks (`revalidateEditedPlan`) and mark the plan `editedSinceAudit: true` so stale AI approvals are invalidated immediately.

---

## 6. How AgentTrio Works

```mermaid
flowchart TD
    A[Authenticated User Event Brief] --> B[Mastermind]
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

Live execution state streams over `POST /api/events/generate/stream` as Server-Sent Events (`stage`, `activity`, `mastermind`, `revision_update`, `complete`, `error`), with client disconnect propagation via `AbortController`.

---

## 7. Mastermind, Workhorse and Devil's Advocate Responsibilities

### Mastermind (`server/agents/mastermind/`)
Lead Event Architect. Analyzes the brief, derives per-guest budget and transition constraints, defines budget and timing guidelines, and decomposes work into prioritized (`HIGH`, `MEDIUM`, `LOW`) tasks across `schedule`, `budget`, `checklist`, and `logistics`. Post-generation normalization rejects empty or malformed task breakdowns before Workhorse runs.

### Workhorse (`server/agents/workhorse/`)
Operations & Execution Planner. Consumes Mastermind's blueprint to generate the chronological schedule, budget allocation (with Contingency Reserve), and operational checklist (always normalized with `completed: false`). During revision, Workhorse receives the exact Round 1 findings and validator errors to produce a corrected plan and `fixesApplied` summary.

### Devil's Advocate (`server/agents/devils-advocate/`)
Skeptical Risk & Quality Auditor. Audits Workhorse's draft alongside deterministic validator output, flags overspending, overlaps, bottlenecks, and missing essentials, triggers revision when blocking defects exist, and performs an independent Round 2 re-audit against prior findings and updated validator results.

---

## 8. Deterministic Validation Strategy

- **Budget Validator (`server/validators/budget.validator.ts`):** Enforces non-empty line items, positive numeric allocations, percentage consistency (within 2.5% tolerance), zero budget overrun (`ROUNDING_EPSILON = 0.01`), <=20% unallocated slack, and a positive Contingency Reserve for budgets `>= 300`.
- **Schedule Validator (`server/validators/schedule.validator.ts`):** Parses strict 24-hour `HH:MM` timestamps, enforces `endTime > startTime`, checks `durationMinutes` consistency, detects overlapping blocks, enforces minimum 5m / maximum 360m single-block limits, checks contextual `Food & Break` durations for `>= 40` and `>= 100` guests, and bounds setup (`<= 120m` early) and wrap-up (`<= 60m` late).
- **Checklist Validator (`server/validators/checklist.validator.ts`):** Requires `>= 6` unique non-empty tasks, valid boolean `completed` flags, assigned owners, at least one `Safety & Contingency` task, at least one pre-event task, and at least one Day-of task.
- **Input & Date Validation (`src/lib/validation.ts`, `server/modules/events/events.validation.ts`):** Calendar-accurate `YYYY-MM-DD` validation (leap years, real month days, rejecting past dates), time window `>= 60` minutes, and strict budget/guest bounds.

---

## 9. Technology Stack

Verified directly against `package.json`:

- **Frontend:** React `19.0.1`, Vite `8.3.0`, TypeScript `7.0.2` (strict mode enabled), Tailwind CSS `4.3.3` (`@tailwindcss/vite`), Motion `12.23.24`, Lucide React `0.546.0`
- **Backend:** Node.js (`>=22.12.0`), Express `4.21.2`, `@google/genai` `3.8.0`, `@supabase/supabase-js` `2.120.0`, `dotenv` `17.2.3`
- **Build & Testing:** `esbuild` `0.28.0` (bundles `server.ts` to `dist/server.mjs`), `tsx` `4.21.0`, Node.js built-in test runner (`node:test` / `node:assert/strict`)

---

## 10. Architecture

```text
├── src/
│   ├── components/
│   │   ├── agents/         # AgentTheatre, AgentActivity, AgentCard, AgentProgress
│   │   ├── event/          # EventBriefPreview, EventDetails, EventForm, EventTypeSelector
│   │   ├── layout/         # TopBar
│   │   ├── plan/           # BudgetBreakdown, EventChecklist, EventSchedule, RiskReport
│   │   ├── ui/             # CommandPalette, ErrorBoundary, ToastRegion, primitives
│   │   └── views/          # OverviewView, CreateEventView, StudioView, SavedPlansView
│   ├── context/            # AuthContext (HttpOnly cookie session state)
│   ├── hooks/              # useGenerateEvent (SSE stream + AbortController cleanup)
│   ├── lib/                # api.ts, format.ts, motion.ts, planIntegrity.ts, samplePlans.ts, validation.ts
│   ├── pages/              # AuthPage (Sign In / Sign Up)
│   ├── types/              # EventInput, Agent, Plan, and StreamEvent types
│   ├── App.tsx             # Route orchestration + lazy code-splitting
│   └── main.tsx
├── server/
│   ├── agents/             # mastermind/, workhorse/, devils-advocate/ (.agent, .prompt, .schema)
│   ├── config/             # env.ts & supabase.ts
│   ├── middleware/         # auth, cors, csrf, error, not-found, rate-limit
│   ├── modules/
│   │   ├── auth/           # auth.{controller,routes,validation,api.test}.ts
│   │   ├── events/         # events.{controller,routes,service,validation,api.test}.ts
│   │   └── plans/          # plans.{controller,routes}.ts (ownership-checked CRUD)
│   ├── orchestration/      # event-orchestrator.ts & event-orchestrator.test.ts
│   ├── utils/              # cookies.ts, gemini.ts (45s timeout + AbortSignal), logger.ts, prompt-safety.ts
│   └── validators/         # {budget,schedule,checklist}.validator.ts & validators.test.ts
├── database/schema.sql     # Supabase PostgreSQL event_plans schema + RLS policies
├── server.ts               # Express + Vite (dev) / dist static SPA (prod) entrypoint
├── render.yaml             # Render Web Service manifest
├── .env.example            # Environment variable template
└── package.json
```

---

## 11. Setup and Installation

- **Runtime Requirement:** Node.js `>=22.12.0`
- **Package Manager:** `npm` (locked via `package-lock.json`)

```bash
git clone https://github.com/TrikamDevasi/AgentTrio.git
cd AgentTrio
npm ci
cp .env.example .env
```

1. Add `GEMINI_API_KEY` to `.env` for live AI generation.
2. *(Optional for Supabase Auth & PostgreSQL persistence)* Run `database/schema.sql` in your Supabase SQL Editor and set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env`.
3. Start development server:

```bash
npm run dev
```

Available scripts in `package.json`:
- `npm run dev` — Starts `tsx server.ts` (Express API + Vite dev middleware)
- `npm run lint` — Runs strict TypeScript checks (`tsc --noEmit`)
- `npm test` — Runs all unit and integration tests via `tsx --test`
- `npm run build:frontend` — Builds only the Vite client bundle into `dist/`
- `npm run build` — Builds Vite client (`dist/`) and bundles `server.ts` into `dist/server.mjs`
- `npm start` — Runs production server (`node dist/server.mjs`)

---

## 12. Environment Configuration

All variables are read server-side from `.env` / environment secrets (except `VITE_API_BASE_URL` which is a public build-time origin prefix):

| Variable | Required | Default | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes (for live AI) | `""` | Server-side Google Gemini API key. Never sent to the browser. |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | `@google/genai` model identifier. |
| `PORT` | No | `3000` | HTTP server port bound on `0.0.0.0`. |
| `NODE_ENV` | No | `development` | Set to `production` in deployed environments. |
| `SUPABASE_URL` | Yes (for server auth/DB) | `""` | Supabase project URL. |
| `SUPABASE_ANON_KEY` | Yes (for server auth/DB) | `""` | Supabase anon key for auth client. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (for server auth/DB) | `""` | Server-only Supabase service role key (never exposed to browser). |
| `COOKIE_DOMAIN` | No | `""` | Optional cookie domain override. |
| `CORS_ORIGIN` | No | `""` | Comma-separated allowed browser origins for decoupled frontend/backend hosting. |
| `VITE_API_BASE_URL` | No | `""` | Optional API origin prefix for decoupled Vite frontend builds. |
| `APP_URL` | No | `""` | Hosted application URL reference. |

---

## 13. Assumptions Made

- **Single Bounded Revision Pass:** One revision loop (`MAX_REVISION_ROUNDS = 1`) balances reliability against latency and LLM cost; plans that still fail Round 2 are surfaced transparently as `Unresolved Issues`.
- **Same-Day Planning Allowed:** `validateEventDate` permits today's local calendar date (`date === todayIso`) for same-day event setups while rejecting strictly past dates.
- **Database Fallback Behaviour:** When Supabase credentials are omitted locally, authenticated routes return `503 SUPABASE_NOT_CONFIGURED` and the frontend falls back to user-scoped `localStorage` only after a session exists (with real Supabase Auth required in production).
- **Single-Process Rate Limiting:** Rate limiting uses bounded in-memory per-IP buckets (`maxBuckets = 10,000`), assuming single-instance Node deployment unless backed by a shared store in future scaling.

---

## 14. Known Limitations

- **No Shared Distributed Rate-Limit Store:** In-memory buckets reset on server restart and do not synchronize across multiple backend replicas.
- **No Automated Browser E2E Suite in CI:** API, orchestrator, validator, and data-integrity suites run offline with mocked agent/auth/repo providers; live Gemini API generation and browser rendering require external credentials/network access.
- **Challenge Catalog Verification:** The official challenge vertical taxonomy and tier-weight guide were not included in the workspace files and should be cross-checked against the organizer portal if needed.

---

## 15. Testing Instructions

Run typechecking, the complete test suite, and the production build:

```bash
npm run lint
npm test
npm run build
```

Verified test suites (`40/40` passing):
- `server/validators/validators.test.ts`: Budget, schedule, checklist, calendar date, input bounds, Mastermind/Workhorse normalization, and prompt-safety sanitization.
- `server/orchestration/event-orchestrator.test.ts`: Multi-agent handoffs, Round 1/Round 2 audits, `MAX_REVISION_ROUNDS = 1`, `Unresolved Issues` enforcement, and `AbortSignal` cancellation.
- `server/modules/events/events.api.test.ts`: `/api/health`, `400` validation & malformed JSON handling, rate limiting + `X-Forwarded-For` spoof resistance, CORS, SSE streaming, `LLM_TIMEOUT`, 500 error sanitization, and disconnect abort.
- `server/modules/auth/auth.api.test.ts`: Sign-up/sign-in validation, duplicate `409`, generic `401`, HttpOnly cookies, token refresh, strict CSRF origin/Fetch-Metadata enforcement (`403`), rate limiting, plan ownership isolation, IDOR hijack prevention (`403`), DB error masking (`500`), and CSP/security headers.
- `server/utils/gemini.test.ts`: Structured JSON parsing, empty response rejection, bounded retry on malformed JSON/503 errors, no retry on 400 errors, `LlmTimeoutError`, and `RequestCancelledError`.
- `src/lib/dataIntegrity.test.ts`: Local storage integrity, sample-data isolation, `revalidateEditedPlan`, deterministic budget metrics, SSE stream error handling, and CSV formula injection escaping.
- `src/components/uiComponents.test.tsx`: Server-rendered verification for `AuthPage`, `EventForm`, `SavedPlansView`, `AgentActivity`, and `RiskReport`.

---

## 16. Deployment Information

- **Frontend Hosting (Vercel — `vercel.json`):**
  - Live URL: https://agenttrio.vercel.app/
  - Build Command: `npm run build:frontend` (output directory: `dist`)
  - Security Headers: `vercel.json` configures `Content-Security-Policy` (allowing `'self'` and `https://*.onrender.com` API/SSE connections), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and `Strict-Transport-Security`.
  - Required Vercel Production Environment Variable:
    - `VITE_API_BASE_URL` = your live Render Web Service URL (e.g. `https://<your-render-service>.onrender.com`, without trailing slash).
- **Backend Hosting (Render Web Service — `render.yaml`):**
  - Build Command: `npm install && npm run build`
  - Start Command: `NODE_ENV=production npm start`
  - Health Check Path: `/api/health`
  - Required Render Environment Secrets:
    - `NODE_ENV=production`
    - `GEMINI_API_KEY`
    - `GEMINI_MODEL=gemini-4-hydrogen`
    - `SUPABASE_URL`
    - `SUPABASE_ANON_KEY`
    - `SUPABASE_SERVICE_ROLE_KEY`
    - `CORS_ORIGIN=https://agenttrio.vercel.app`
- **Cross-Origin Cookie & SSE Behaviour:** When `NODE_ENV=production` and `CORS_ORIGIN` is configured, Express issues `HttpOnly; Secure; SameSite=None` auth cookies, sets `Vary: Origin` + `Access-Control-Allow-Credentials: true`, disables proxy buffering (`X-Accel-Buffering: no`) for SSE streams, and normalizes trailing slashes on `CORS_ORIGIN`.
- **Supabase Database Setup:** Run `database/schema.sql` in the Supabase SQL Editor before enabling user persistence.

---

## 17. Live Website URL

https://agenttrio.vercel.app/

---

## 18. Public Repository URL

https://github.com/TrikamDevasi/AgentTrio

import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../context/AuthContext';
import { AuthPage } from '../pages/AuthPage';
import type { EventPlanResult } from '../types/event';
import { AgentActivity } from './agents/AgentActivity';
import { EventForm } from './event/EventForm';
import { RiskReport } from './plan/RiskReport';
import { SavedPlansView } from './views/SavedPlansView';

function makeSamplePlan(overrides: Partial<EventPlanResult> = {}): EventPlanResult {
  return {
    id: 'ui-plan-1',
    createdAt: '2026-12-09T09:00:00.000Z',
    source: 'ai-live',
    input: {
      title: 'Annual Robotics Expo',
      eventType: 'Tech Conference',
      date: '2027-04-15',
      startTime: '09:00',
      endTime: '17:00',
      budget: 25000,
      currency: 'USD',
      guests: 200,
      venue: 'Expo Hall B',
      notes: 'Requires 3-phase power',
    },
    mastermind: {
      strategySummary: 'Split expo floor and keynote track.',
      keyConstraints: ['Cap 25,000 USD'],
      budgetGuideline: '10% reserve',
      timingGuideline: '15m changeover',
      tasks: [],
    },
    schedule: [],
    budget: [],
    checklist: [
      {
        id: 'c1',
        task: 'Verify power drops',
        category: 'AV & Tech',
        priority: 'Critical',
        dueWindow: 'T-1 day',
        owner: 'AV Lead',
        completed: true,
      },
    ],
    riskReport: {
      verdict: 'Unresolved Issues',
      executiveSummary: 'Catering buffer remains tight.',
      revisionCount: 1,
      revisionHistory: [],
      findings: [
        {
          id: 'f1',
          severity: 'Critical',
          area: 'Schedule',
          title: 'Short lunch turnaround',
          detail: 'Only 10 minutes between keynote and lunch.',
          recommendedFix: 'Extend lunch break to 30 minutes.',
          status: 'UNRESOLVED',
        },
      ],
      residualRisks: [
        {
          id: 'r1',
          severity: 'Medium',
          risk: 'Check-in queue spike',
          mitigation: 'Open 2 QR scan lanes.',
          owner: 'Ops Lead',
        },
      ],
    },
    validation: {
      budgetValid: true,
      totalAllocated: 22500,
      budgetRemaining: 2500,
      budgetIssues: [],
      scheduleValid: false,
      scheduleIssues: ['Lunch window too short for 200 guests.'],
      checklistValid: true,
      checklistIssues: [],
    },
    activityLog: [
      {
        id: 'a1',
        timestamp: '2026-12-09T09:00:01.000Z',
        agent: 'mastermind',
        round: 1,
        action: 'Blueprint assigned',
        summary: 'Created 5 tasks.',
        outcome: 'handoff',
      },
    ],
    ...overrides,
  };
}

test('AuthPage renders accessible Sign In / Sign Up controls and redirect notice', () => {
  const html = renderToStaticMarkup(
    createElement(
      AuthProvider,
      null,
      createElement(AuthPage, {
        redirectNotice: 'Sign in required.',
        onSuccess: () => {},
      })
    )
  );
  assert.ok(html.includes('role="tablist"'));
  assert.ok(html.includes('aria-selected="true"'));
  assert.ok(html.includes('Sign in required.'));
  assert.ok(html.includes('auth-email'));
  assert.ok(html.includes('auth-password'));
});

test('EventForm renders labeled brief inputs, quick-fill presets, and submit button', () => {
  const html = renderToStaticMarkup(
    createElement(EventForm, {
      isRunning: false,
      onSubmit: () => {},
    })
  );
  assert.ok(html.includes('id="event-title"'));
  assert.ok(html.includes('id="event-date"'));
  assert.ok(html.includes('id="event-budget"'));
  assert.ok(html.includes('id="event-guests"'));
  assert.ok(html.includes('Dispatch Agent Trio'));
});

test('SavedPlansView renders empty state and populated plan cards accurately', () => {
  const emptyHtml = renderToStaticMarkup(
    createElement(SavedPlansView, {
      plans: [],
      activePlanId: null,
      onOpenPlan: () => {},
      onDeletePlan: () => {},
      onCreateNew: () => {},
    })
  );
  assert.ok(emptyHtml.includes('No events created yet'));

  const populatedHtml = renderToStaticMarkup(
    createElement(SavedPlansView, {
      plans: [makeSamplePlan()],
      activePlanId: 'ui-plan-1',
      onOpenPlan: () => {},
      onDeletePlan: () => {},
      onCreateNew: () => {},
    })
  );
  assert.ok(populatedHtml.includes('Annual Robotics Expo'));
  assert.ok(populatedHtml.includes('Unresolved Issues'));
});

test('AgentActivity and RiskReport render polite live log, audit alerts, and deterministic failures', () => {
  const plan = makeSamplePlan({ editedSinceAudit: true });
  const activityHtml = renderToStaticMarkup(
    createElement(AgentActivity, { entries: plan.activityLog })
  );
  assert.ok(activityHtml.includes('aria-live="polite"'));
  assert.ok(activityHtml.includes('Blueprint assigned'));

  const riskHtml = renderToStaticMarkup(createElement(RiskReport, { plan }));
  assert.ok(riskHtml.includes('role="alert"'));
  assert.ok(riskHtml.includes('Modified — Re-Audit Required'));
  assert.ok(riskHtml.includes('Lunch window too short for 200 guests.'));
  assert.ok(riskHtml.includes('Short lunch turnaround'));
});

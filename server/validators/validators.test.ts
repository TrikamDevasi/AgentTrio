import assert from 'node:assert/strict';
import test from 'node:test';
import type { BudgetItem, ChecklistItem, MastermindPlan, ScheduleItem } from '../../src/types/event';
import { validateEventDate } from '../../src/lib/validation';
import { validateAndNormalizeMastermindPlan } from '../agents/mastermind/mastermind.agent';
import { validateEventInput } from '../modules/events/events.validation';
import { validateBudget } from './budget.validator';
import { validateChecklist } from './checklist.validator';
import { validateSchedule } from './schedule.validator';

const TEST_TODAY = '2026-12-09';

test('validateBudget passes when allocations fit budget with contingency reserve and floating-point precision', () => {
  const items: BudgetItem[] = [
    { id: '1', category: 'Venue', allocated: 1666.67, percentage: 33.3, vendorOrScope: 'Hall', priority: 'Essential', notes: '' },
    { id: '2', category: 'Catering', allocated: 1666.67, percentage: 33.3, vendorOrScope: 'Buffet', priority: 'Essential', notes: '' },
    { id: '3', category: 'AV & Tech', allocated: 1166.66, percentage: 23.3, vendorOrScope: 'Stage', priority: 'High', notes: '' },
    { id: '4', category: 'Contingency Reserve', allocated: 500, percentage: 10, vendorOrScope: 'Buffer', priority: 'High', notes: '' },
  ];
  const result = validateBudget(items, 5000);
  assert.equal(result.valid, true);
  assert.equal(result.totalAllocated, 5000);
  assert.equal(result.remaining, 0);
  assert.equal(result.overrunAmount, 0);
});

test('validateBudget flags overspending, negative amounts, percentage mismatch, and missing contingency', () => {
  const overBudget: BudgetItem[] = [
    { id: '1', category: 'Venue', allocated: 3200, vendorOrScope: 'Hall', priority: 'Essential', notes: '' },
    { id: '2', category: 'Catering', allocated: 2400, vendorOrScope: 'Buffet', priority: 'Essential', notes: '' },
  ];
  const result = validateBudget(overBudget, 5000);
  assert.equal(result.valid, false);
  assert.equal(result.overrunAmount, 600);
  assert.ok(result.issues.some((msg) => msg.includes('exceeds the event budget')));
  assert.ok(result.issues.some((msg) => msg.includes('contingency')));

  const badAmounts: BudgetItem[] = [
    { id: '1', category: 'Venue', allocated: -100, vendorOrScope: 'Hall', priority: 'Essential', notes: '' },
    { id: '2', category: 'Catering', allocated: 1000, percentage: 90, vendorOrScope: 'Food', priority: 'Essential', notes: '' },
    { id: '3', category: 'Contingency Reserve', allocated: 0, vendorOrScope: 'Buffer', priority: 'High', notes: '' },
  ];
  const badRes = validateBudget(badAmounts, 2000);
  assert.equal(badRes.valid, false);
  assert.ok(badRes.issues.some((msg) => msg.includes('invalid negative')));
  assert.ok(badRes.issues.some((msg) => msg.includes('mismatches its allocation share')));
  assert.ok(badRes.issues.some((msg) => msg.includes('zero allocation')));
});

test('validateSchedule detects overlaps, invalid time formats, zero duration, duration mismatch, and tight food window', () => {
  const overlapping: ScheduleItem[] = [
    { id: 's1', startTime: '09:00', endTime: '10:30', durationMinutes: 90, title: 'Opening Keynote', phase: 'Main Program', location: 'Main Hall', owner: 'Stage Lead', notes: '' },
    { id: 's2', startTime: '10:00', endTime: '11:00', durationMinutes: 60, title: 'Workshop Track A', phase: 'Main Program', location: 'Room B', owner: 'Host', notes: '' },
  ];
  const overlapRes = validateSchedule(overlapping, '09:00', '17:00');
  assert.equal(overlapRes.valid, false);
  assert.equal(overlapRes.overlaps.length, 1);
  assert.equal(overlapRes.overlaps[0].overlapMinutes, 30);

  const badTimesAndDurations: ScheduleItem[] = [
    { id: 's1', startTime: '25:00', endTime: '10:00', title: 'Bad Clock', phase: 'Setup', location: 'Hall', owner: 'Ops', notes: '' },
    { id: 's2', startTime: '10:00', endTime: '10:00', title: 'Zero Duration', phase: 'Arrival', location: 'Lobby', owner: 'Ops', notes: '' },
    { id: 's3', startTime: '12:00', endTime: '12:08', durationMinutes: 30, title: 'Quick Lunch', phase: 'Food & Break', location: 'Quad', owner: 'Catering', notes: '' },
  ];
  const contextualRes = validateSchedule(badTimesAndDurations, '09:00', '17:00', { guests: 200, eventType: 'College Fest' });
  assert.equal(contextualRes.valid, false);
  assert.ok(contextualRes.issues.some((msg) => msg.includes('invalid time format')));
  assert.ok(contextualRes.issues.some((msg) => msg.includes('zero or negative duration')));
  assert.ok(contextualRes.issues.some((msg) => msg.includes('declares 30 minutes')));
  assert.ok(contextualRes.issues.some((msg) => msg.includes('200 guests')));
});

test('validateSchedule passes for sequential clash-free schedule', () => {
  const schedule: ScheduleItem[] = [
    { id: 's1', startTime: '08:30', endTime: '09:15', durationMinutes: 45, title: 'Venue Setup & AV Check', phase: 'Setup', location: 'Auditorium', owner: 'AV Lead', notes: '' },
    { id: 's2', startTime: '09:15', endTime: '10:00', durationMinutes: 45, title: 'Guest Registration', phase: 'Arrival', location: 'Lobby', owner: 'Ops Lead', notes: '' },
    { id: 's3', startTime: '10:00', endTime: '11:30', durationMinutes: 90, title: 'Main Keynote', phase: 'Main Program', location: 'Auditorium', owner: 'Program Lead', notes: '' },
  ];
  const result = validateSchedule(schedule, '09:00', '17:00', { guests: 100 });
  assert.equal(result.valid, true);
  assert.equal(result.overlaps.length, 0);
});

test('validateChecklist enforces pre-event, day-of, safety tasks, ownership, completion state, and uniqueness', () => {
  const validItems: ChecklistItem[] = [
    { id: 'c1', task: 'Confirm venue permit and load-in hours', category: 'Venue', priority: 'Critical', dueWindow: 'T-14 days', owner: 'Ops', completed: false },
    { id: 'c2', task: 'Finalize dietary headcount with caterer', category: 'Catering', priority: 'High', dueWindow: 'T-5 days', owner: 'Food Lead', completed: false },
    { id: 'c3', task: 'Test stage microphones and backup batteries', category: 'AV & Tech', priority: 'Critical', dueWindow: 'Day-of 08:00', owner: 'AV Lead', completed: false },
    { id: 'c4', task: 'Print QR check-in signage', category: 'Marketing & Guests', priority: 'High', dueWindow: 'T-3 days', owner: 'Design', completed: false },
    { id: 'c5', task: 'Brief volunteers on check-in lanes', category: 'Operations', priority: 'High', dueWindow: 'Day-of 08:30', owner: 'Volunteer Lead', completed: false },
    { id: 'c6', task: 'Stage first-aid kit and rain backup plan', category: 'Safety & Contingency', priority: 'Critical', dueWindow: 'Day-of 08:15', owner: 'Safety Officer', completed: false },
  ];
  assert.equal(validateChecklist(validItems).valid, true);

  const brokenItems: ChecklistItem[] = [
    ...validItems.slice(0, 5).map((item) => ({
      ...item,
      task: item.task.replace(' and backup batteries', ''),
    })),
    { ...validItems[0], id: 'c6', owner: '', completed: 'nope' as unknown as boolean },
  ];
  const brokenCheck = validateChecklist(brokenItems);
  assert.equal(brokenCheck.valid, false);
  assert.ok(brokenCheck.issues.some((msg) => msg.includes('Duplicate')));
  assert.ok(brokenCheck.issues.some((msg) => msg.includes('no assigned owner')));
  assert.ok(brokenCheck.issues.some((msg) => msg.includes('invalid completion state')));
  assert.ok(brokenCheck.issues.some((msg) => msg.includes('safety or contingency')));
});

test('validateEventDate handles calendar validity, leap years, past dates, and today policy cleanly', () => {
  assert.equal(validateEventDate('2026-12-25', TEST_TODAY).valid, true);
  assert.equal(validateEventDate(TEST_TODAY, TEST_TODAY).valid, true); // Today's date allowed
  assert.equal(validateEventDate('2028-02-29', TEST_TODAY).valid, true); // Valid leap year
  assert.equal(validateEventDate('2026-02-29', TEST_TODAY).valid, false); // Invalid leap year
  assert.equal(validateEventDate('2026-02-31', TEST_TODAY).valid, false); // Invalid Feb day
  assert.equal(validateEventDate('2026-13-01', TEST_TODAY).valid, false); // Invalid month
  assert.equal(validateEventDate('2026-00-10', TEST_TODAY).valid, false); // Invalid month 00
  assert.equal(validateEventDate('2026-04-31', TEST_TODAY).valid, false); // Invalid day for April
  assert.equal(validateEventDate('2026-12-08', TEST_TODAY).valid, false); // Past event date rejected
});

test('validateEventInput enforces all bounds, calendar dates, and payload sanitization', () => {
  const bad = validateEventInput(
    {
      title: '',
      eventType: 'Workshop',
      date: '2026-02-31',
      startTime: '18:00',
      endTime: '17:00',
      budget: 15_000_000,
      guests: 75_000,
    },
    TEST_TODAY
  );
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.date);
  assert.ok(bad.errors.endTime);
  assert.ok(bad.errors.budget);
  assert.ok(bad.errors.guests);

  const good = validateEventInput(
    {
      title: 'Autumn Design Workshop',
      eventType: 'Workshop',
      date: '2026-12-20',
      startTime: '09:00',
      endTime: '16:30',
      budget: 2400,
      currency: 'USD',
      guests: 45,
      venue: 'Studio North',
      notes: 'Hands-on prototyping tables needed',
    },
    TEST_TODAY
  );
  assert.equal(good.valid, true);
  assert.equal(good.sanitized?.title, 'Autumn Design Workshop');
});

test('validateAndNormalizeMastermindPlan rejects empty/malformed task lists and enforces priority', () => {
  assert.throws(() =>
    validateAndNormalizeMastermindPlan({
      strategySummary: 'Good plan',
      keyConstraints: ['One constraint'],
      budgetGuideline: 'Cap 100%',
      timingGuideline: 'No overlaps',
      tasks: [],
    } as MastermindPlan)
  );

  const normalized = validateAndNormalizeMastermindPlan({
    strategySummary: 'Split auditorium and courtyard.',
    keyConstraints: ['Cap catering <= 35%'],
    budgetGuideline: 'Reserve 8%',
    timingGuideline: '15m transition buffer',
    tasks: [
      {
        id: 't1',
        title: 'Build timeline',
        workstream: 'schedule',
        assignedTo: 'Workhorse',
        priority: 'HIGH',
        objective: 'Create clash-free day schedule',
        targetConstraint: 'Zero overlaps',
      },
    ],
  });

  assert.equal(normalized.tasks[0].priority, 'HIGH');
  assert.equal(normalized.tasks[0].assignedTo, 'Workhorse');
});

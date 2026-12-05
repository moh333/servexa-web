import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plannedTimes } from '../src/modules/visits/lib/scheduling.ts';
import { isOverdue } from '../src/modules/visits/lib/day.ts';
import { urgencyGroup } from '../src/modules/warranties/lib/alertWindow.ts';

test('three devices an hour apart start at the chosen time', () => {
  const times = plannedTimes('2026-12-10T09:00', 3, 60);
  assert.deepEqual(
    times.map((time) => [time.getHours(), time.getMinutes()]),
    [
      [9, 0],
      [10, 0],
      [11, 0],
    ],
  );
  assert.equal(times[2].getDate(), 10);
});

test('spacing past midnight moves to the next day', () => {
  const times = plannedTimes('2026-12-10T23:30', 2, 45);
  assert.equal(times[1].getDate(), 11);
  assert.equal(times[1].getHours(), 0);
  assert.equal(times[1].getMinutes(), 15);
});

test('no time, or no devices, plans nothing', () => {
  assert.deepEqual(plannedTimes('', 3, 60), []);
  assert.deepEqual(plannedTimes('2026-12-10T09:00', 0, 60), []);
});

test('a visit without a date is never overdue', () => {
  assert.equal(isOverdue(null), false);
  assert.equal(isOverdue('2000-01-01T00:00:00Z'), true);
});

test('urgency follows the tenant window, not a fixed 30 days', () => {
  assert.equal(urgencyGroup(-1, 60), 'expired');
  assert.equal(urgencyGroup(5, 60), 'within_week');
  assert.equal(urgencyGroup(45, 60), 'within_window');
  assert.equal(urgencyGroup(45, 30), 'later');
  assert.equal(urgencyGroup(90, 60), 'later');
});

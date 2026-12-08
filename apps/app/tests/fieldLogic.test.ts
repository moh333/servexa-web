import assert from 'node:assert/strict';
import { test } from 'node:test';
import { failureOutcome, nextToSend, type QueuedWork } from '../src/offline/outboxPolicy.ts';
import { fitWithin, photoFileName } from '../src/offline/imageSize.ts';
import { queuedByVisit } from '../src/offline/queued.ts';
import { addressParts, arrangeDay, mapsHref, telHref } from '../src/modules/visits/lib/day.ts';
import type { Visit } from '../src/modules/visits/types.ts';

test('a failed send is retried unless the server refused it', () => {
  // No response at all (airplane mode), server trouble, rate limit, expired session
  for (const status of [undefined, 401, 408, 429, 500, 503]) {
    assert.equal(failureOutcome(status), 'retry', String(status));
  }
  // The server looked at it and said no: kept with the reason, not resent blindly
  for (const status of [400, 403, 404, 409, 413, 422]) {
    assert.equal(failureOutcome(status), 'rejected', String(status));
  }
});

test('queued work goes in order; a completion waits for its arrival; a refusal does not block the rest', () => {
  const item = (seq: number, visitId: number, kind: QueuedWork['kind'], state: QueuedWork['state'] = 'pending'): QueuedWork => ({
    seq,
    visitId,
    kind,
    state,
  });

  assert.equal(nextToSend([item(3, 1, 'complete'), item(1, 1, 'arrive'), item(2, 1, 'photo')])?.seq, 1);

  // Arrival refused: its completion must not overtake it, but photos and other visits go on
  const arrivalRefused = [item(1, 1, 'arrive', 'rejected'), item(2, 1, 'complete'), item(3, 1, 'photo'), item(4, 2, 'complete')];
  assert.equal(nextToSend(arrivalRefused)?.seq, 3);
  assert.equal(nextToSend(arrivalRefused.filter((entry) => entry.seq !== 3))?.seq, 4);

  // A refused photo never holds up the report
  assert.equal(nextToSend([item(1, 1, 'photo', 'rejected'), item(2, 1, 'complete')])?.seq, 2);

  assert.equal(nextToSend([item(1, 1, 'photo', 'rejected')]), null);
  assert.equal(nextToSend([]), null);
});

test('photos are resized to a 1600px long edge, never enlarged', () => {
  assert.deepEqual(fitWithin(4032, 3024), { width: 1600, height: 1200 });
  assert.deepEqual(fitWithin(3024, 4032), { width: 1200, height: 1600 });
  assert.deepEqual(fitWithin(1200, 900), { width: 1200, height: 900 });
  assert.deepEqual(fitWithin(1600, 1600), { width: 1600, height: 1600 });
  assert.equal(photoFileName(new Date(2026, 11, 4, 9, 5), 1), 'photo-2026-12-04-0905-2.jpg');
});

function visit(id: number, time: string, status: Visit['status'], extra: Partial<Visit> = {}): Visit {
  return {
    id,
    device_id: id * 10,
    device: null,
    engineer_id: 7,
    engineer: null,
    type: 'periodic_maintenance',
    type_label: 'Periodic Maintenance',
    title: null,
    scheduled_at: `2026-12-04T${time}:00.000Z`,
    completed_at: null,
    status,
    status_label: status,
    findings: null,
    actions_taken: null,
    parts_used: null,
    customer_signature: null,
    notes: null,
    ...extra,
  };
}

test('the day: the visit under way (or else the next) first, open ones in time order, finished ones at the bottom', () => {
  const visits = [
    visit(1, '13:00', 'scheduled'),
    visit(2, '08:00', 'completed'),
    visit(3, '10:00', 'scheduled'),
    visit(4, '11:00', 'in_progress'),
    visit(5, '09:00', 'skipped'),
  ];
  const day = arrangeDay(visits, new Map());
  assert.equal(day.primary?.visit.id, 4);
  assert.deepEqual(day.upcoming.map((item) => item.visit.id), [3, 1]);
  assert.deepEqual(day.done.map((item) => item.visit.id), [2, 5]);
  assert.equal(day.total, 5);
  assert.equal(day.completed, 1);

  // Nothing under way: the earliest open visit is next
  assert.equal(arrangeDay([visit(1, '13:00', 'scheduled'), visit(3, '10:00', 'scheduled')], new Map()).primary?.visit.id, 3);
});

test('work done offline shows at once, marked as waiting to send; refused work does not count', () => {
  const visits = [visit(1, '08:00', 'scheduled'), visit(2, '10:00', 'scheduled'), visit(3, '12:00', 'scheduled')];
  const queued = queuedByVisit([
    { visitId: 1, kind: 'arrive', state: 'pending', arrivedAt: '2026-12-04T08:05:00.000Z', createdAt: '2026-12-04T08:05:00.000Z' },
    { visitId: 1, kind: 'complete', state: 'pending', createdAt: '2026-12-04T08:50:00.000Z' },
    { visitId: 2, kind: 'arrive', state: 'pending', arrivedAt: '2026-12-04T10:02:00.000Z', createdAt: '2026-12-04T10:02:00.000Z' },
    { visitId: 3, kind: 'arrive', state: 'rejected', createdAt: '2026-12-04T12:01:00.000Z' },
  ]);
  const day = arrangeDay(visits, queued);

  assert.equal(day.primary?.visit.id, 2);
  assert.equal(day.primary?.status, 'in_progress');
  assert.equal(day.primary?.arrivedAt, '2026-12-04T10:02:00.000Z');
  assert.equal(day.primary?.pending, true);
  assert.deepEqual(day.done.map((item) => [item.visit.id, item.status, item.pending]), [[1, 'completed', true]]);
  // The refused arrival leaves visit 3 scheduled and not "waiting"
  assert.deepEqual(day.upcoming.map((item) => [item.visit.id, item.status, item.pending]), [[3, 'scheduled', false]]);
  assert.equal(day.completed, 1);
});

test('call and directions links', () => {
  assert.equal(telHref('0100 123 4567'), 'tel:01001234567');
  assert.equal(telHref('+20 (2) 2222-2222'), 'tel:+20222222222');
  assert.equal(telHref(''), null);
  assert.equal(telHref(null), null);

  assert.equal(
    mapsHref({ address: '12 Kasr El Aini St', city: 'Cairo', governorate: 'Cairo' }),
    'https://www.google.com/maps/search/?api=1&query=12%20Kasr%20El%20Aini%20St%2C%20Cairo',
  );
  assert.equal(mapsHref({ address: null, city: '', governorate: null }), null);
  assert.deepEqual(addressParts({ address: ' 1 Nile St ', city: 'Giza', governorate: 'Giza' }), ['1 Nile St', 'Giza']);
  assert.equal(mapsHref(null), null);
});

test('the day counts its visits by state, and the greeting follows the hour', async () => {
  const { arrangeDay: arrange, dayPart } = await import('../src/modules/visits/lib/day.ts');
  const base = { device_id: 1, device: null, engineer_id: 1, engineer: null, type: 'periodic_maintenance', type_label: '', title: null, completed_at: null, status_label: '', findings: null, actions_taken: null, parts_used: null, customer_signature: null, notes: null } as const;
  const day = arrange(
    [
      { ...base, id: 1, scheduled_at: '2026-12-05T08:00:00Z', status: 'completed' },
      { ...base, id: 2, scheduled_at: '2026-12-05T09:00:00Z', status: 'scheduled' },
      { ...base, id: 3, scheduled_at: '2026-12-05T10:00:00Z', status: 'scheduled' },
      { ...base, id: 4, scheduled_at: '2026-12-05T11:00:00Z', status: 'skipped' },
    ],
    // Arrived offline: already counts as under way
    new Map([[2, { arrivedAt: '2026-12-05T09:05:00Z', waiting: true }]]),
  );
  assert.deepEqual(day.counts, { unscheduled: 0, scheduled: 1, in_progress: 1, completed: 1, skipped: 1 });

  assert.equal(dayPart(6), 'morning');
  assert.equal(dayPart(11), 'morning');
  assert.equal(dayPart(12), 'afternoon');
  assert.equal(dayPart(16), 'afternoon');
  assert.equal(dayPart(17), 'evening');
  assert.equal(dayPart(2), 'evening');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AREA_CODES,
  JOB_TYPES,
  JOB_TYPE_LETTERS,
  contractLabel,
  describeReference,
  normaliseReference,
  visitReference,
} from '../src/lib/serviceRequests.ts';

test('ten job types with distinct letters, and 27 areas', () => {
  assert.equal(JOB_TYPES.length, 10);
  assert.equal(new Set(JOB_TYPES.map((type) => JOB_TYPE_LETTERS[type])).size, 10);
  assert.equal(new Set(AREA_CODES).size, 27);
});

test('a decoded reference reads as one line', () => {
  const parts = {
    type: 'periodic_maintenance', type_letter: 'P', type_label: 'Periodic Maintenance', week: 40, day: 6, year: 2026,
    opened_on: '2026-10-03', area: 'DK', area_label: 'Dakahlia', sequence: 8, request_reference: 'P40626DK08', visit_number: 2,
  } as const;
  const template = '{type} · week {week}, day {day} of {year} · {area} · sequence {sequence} · visit {visit}';
  assert.equal(describeReference(parts, template, String), 'Periodic Maintenance · week 40, day 6 of 2026 · Dakahlia (DK) · sequence 08 · visit 2');
  // Without a visit number, the part naming it goes, label and all
  assert.equal(describeReference({ ...parts, visit_number: null }, template, String), 'Periodic Maintenance · week 40, day 6 of 2026 · Dakahlia (DK) · sequence 08');
  assert.equal(
    describeReference({ ...parts, visit_number: null }, '{type}، الأسبوع {week}، {area}، الزيارة {visit}', String),
    'Periodic Maintenance، الأسبوع 40، Dakahlia (DK)',
  );
});

test('references normalise as the API does, and a visit takes its own number except in periodic maintenance', () => {
  assert.equal(normaliseReference(' p40626-dk/08 2'), 'P40626DK082');
  assert.equal(visitReference('R40626DK081', 3), 'R40626DK083');
  assert.equal(visitReference('P40626DK100', 1), 'P40626DK100');
  assert.equal(visitReference(null, 3), null);
});

test('a contract without a reference is called by its certificate, else its id', () => {
  assert.equal(contractLabel({ id: 4, reference: 'CNT-1' }), 'CNT-1');
  assert.equal(contractLabel({ id: 4, reference: null, certificate_number: '12/2026' }), '12/2026');
  assert.equal(contractLabel({ id: 4, reference: null }), '#4');
});

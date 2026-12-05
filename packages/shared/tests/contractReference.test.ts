import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeReference } from '../src/lib/contractReference.ts';

test('a decoded reference reads as one line', () => {
  const line = describeReference(
    { type: 'P', type_label: 'Preventive', week: 40, day: 6, year: 2026, area: 'DM', area_label: 'Damietta', sequence: '25', visit_number: 9 },
    '{type} · week {week}, day {day} of {year} · area {area} · sequence {sequence} · visit {visit}',
    String,
  );
  assert.equal(line, 'Preventive · week 40, day 6 of 2026 · area Damietta (DM) · sequence 25 · visit 9');
});

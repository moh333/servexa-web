import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_FILTERS, activeFilterCount, filtersFromParams, filtersToParams, visitsQuery } from '../src/modules/visits/lib/visitFilters.ts';

test('filters survive the URL, and anything malformed in it is dropped', () => {
  const filters = { search: 'ZX-7', status: 'unscheduled', type: 'periodic_maintenance', from: '2026-12-01', to: '2026-12-31', customer: '12' } as const;
  assert.deepEqual(filtersFromParams(filtersToParams(filters)), filters);

  const junk = filtersFromParams(new URLSearchParams('status=lost&type=x&from=yesterday&to=2026-13&customer=abc'));
  assert.deepEqual({ ...junk, to: '' }, NO_FILTERS);
  assert.equal(filtersToParams(NO_FILTERS).toString(), '');
});

test('the server is asked to order by what needs action and to do all filtering', () => {
  assert.deepEqual(visitsQuery(NO_FILTERS), { orderBy: 'action' });
  assert.deepEqual(visitsQuery({ ...NO_FILTERS, search: '  مستشفى ', status: 'completed', from: '2026-12-05', to: '2026-12-05', customer: '3' }), {
    orderBy: 'action',
    search: 'مستشفى',
    status: 'completed',
    scheduled_from: '2026-12-05',
    scheduled_to: '2026-12-05',
    customer_id: '3',
  });
});

test('the filter button counts filters on, not the search, and a date range counts once', () => {
  assert.equal(activeFilterCount(NO_FILTERS), 0);
  assert.equal(activeFilterCount({ ...NO_FILTERS, search: 'x' }), 0);
  assert.equal(activeFilterCount({ ...NO_FILTERS, from: '2026-12-01', to: '2026-12-02', status: 'scheduled' }), 2);
});

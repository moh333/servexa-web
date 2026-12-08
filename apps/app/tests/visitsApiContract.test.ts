import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  NO_FILTERS,
  VISITS_PAGE_SIZE,
  VISIT_ORDER_BY,
  VISIT_STATUSES,
  VISIT_TYPES,
  visitHistoryQuery,
  visitsQuery,
  type VisitFilters,
} from '../src/modules/visits/lib/visitFilters.ts';

/**
 * What GET /visits accepts, mirrored from the API's IndexVisitRequest. The
 * app is checked against it below, and it is checked against the API's own
 * source whenever servexa-api sits next to servexa-web (or SERVEXA_API_DIR
 * points at it), so neither side can drift without a test failing.
 */
const GET_VISITS = {
  orderBy: ['scheduled_at', 'created_at', 'status', 'action'],
  direction: ['asc', 'desc'],
  status: ['unscheduled', 'scheduled', 'in_progress', 'completed', 'skipped'],
  type: [
    'installation', 'periodic_maintenance', 'repair', 'connectivity', 'upgrade',
    'training', 'support', 'workshop', 'evaluation', 'inspection',
  ],
  perPage: { min: 1, max: 50 },
  /** Accepted with a format rule (integer, date, string) rather than a list. */
  freeForm: [
    'device', 'device_id', 'customer', 'customer_id', 'contract_id', 'engineer_id', 'assigned_to',
    'request_id', 'search', 'scheduled_from', 'scheduled_to',
  ],
} as const;

/** Read by the paginator rather than the request's rules. */
const PAGINATOR_PARAMS = ['page'];

function assertAccepted(query: Record<string, string | number>, label: string): void {
  const known = new Set<string>([
    ...GET_VISITS.freeForm, ...PAGINATOR_PARAMS, 'orderBy', 'direction', 'status', 'type', 'per_page',
  ]);
  for (const [name, value] of Object.entries(query)) {
    assert.ok(known.has(name), `${label}: GET /visits has no "${name}" parameter`);
    const list = name === 'orderBy' || name === 'direction' || name === 'status' || name === 'type'
      ? (GET_VISITS[name] as readonly string[])
      : null;
    if (list) {
      assert.ok(list.includes(String(value)), `${label}: GET /visits rejects ${name}=${value}`);
    }
    if (name === 'per_page') {
      const perPage = Number(value);
      assert.ok(
        Number.isInteger(perPage) && perPage >= GET_VISITS.perPage.min && perPage <= GET_VISITS.perPage.max,
        `${label}: GET /visits rejects per_page=${value}`,
      );
    }
  }
}

/** Every filter on, one at a time and all together, for each status and type. */
function everyFilterCombination(): VisitFilters[] {
  const full = { search: 'ZX-7', from: '2026-12-01', to: '2026-12-31', customer: '12' };
  const combos: VisitFilters[] = [NO_FILTERS, { ...NO_FILTERS, ...full }];
  for (const status of VISIT_STATUSES) {
    combos.push({ ...NO_FILTERS, status }, { ...NO_FILTERS, ...full, status });
  }
  for (const type of VISIT_TYPES) {
    combos.push({ ...NO_FILTERS, type }, { ...NO_FILTERS, ...full, type });
  }
  return combos;
}

test('the visits screen sends only parameters and values GET /visits accepts', () => {
  for (const filters of everyFilterCombination()) {
    for (const page of [1, 2]) {
      assertAccepted({ ...visitsQuery(filters), page, per_page: VISITS_PAGE_SIZE }, `visits screen ${JSON.stringify(filters)}`);
    }
  }
});

test('the history screen sends only parameters and values GET /visits accepts', () => {
  assertAccepted({ ...visitHistoryQuery('2026-12-01', '2026-12-31'), page: 2 }, 'history screen');
});

test('every order, status and type the app can send is one the API accepts', () => {
  for (const orderBy of VISIT_ORDER_BY) {
    assert.ok((GET_VISITS.orderBy as readonly string[]).includes(orderBy), `orderBy=${orderBy}`);
  }
  for (const status of VISIT_STATUSES) {
    assert.ok((GET_VISITS.status as readonly string[]).includes(status), `status=${status}`);
  }
  for (const type of VISIT_TYPES) {
    assert.ok((GET_VISITS.type as readonly string[]).includes(type), `type=${type}`);
  }
});

const apiDir = process.env.SERVEXA_API_DIR
  ? `${process.env.SERVEXA_API_DIR.replace(/\/$/, '')}/`
  : new URL('../../../../servexa-api/', import.meta.url).pathname;
const requestFile = `${apiDir}app/Modules/Visits/Http/Requests/IndexVisitRequest.php`;

function quotedList(source: string): string[] {
  return [...source.matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

function enumValues(file: string): string[] {
  return [...readFileSync(`${apiDir}${file}`, 'utf8').matchAll(/case \w+ = '([^']+)';/g)].map((match) => match[1]);
}

test('the mirrored contract matches the API source', { skip: existsSync(requestFile) ? false : `no API checkout at ${apiDir}` }, () => {
  const source = readFileSync(requestFile, 'utf8');
  const rules = source.slice(source.indexOf('function rules'), source.indexOf('function messages'));
  const ruleFor = (name: string): string => {
    const match = rules.match(new RegExp(`'${name}' => \\[(.*)\\],`));
    assert.ok(match, `IndexVisitRequest has no rule for ${name}`);
    return match[1];
  };
  const inList = (name: string): string[] => {
    const match = ruleFor(name).match(/Rule::in\(\[([^\]]*)\]\)/);
    assert.ok(match, `${name} is not a literal Rule::in list`);
    return quotedList(match[1]);
  };

  assert.deepEqual([...inList('orderBy')].sort(), [...GET_VISITS.orderBy].sort());
  assert.deepEqual([...inList('direction')].sort(), [...GET_VISITS.direction].sort());
  assert.match(ruleFor('status'), /VisitStatus::values\(\)/);
  assert.deepEqual(enumValues('app/Modules/Visits/Enums/VisitStatus.php').sort(), [...GET_VISITS.status].sort());
  assert.match(ruleFor('type'), /JobType::values\(\)/);
  assert.deepEqual(enumValues('app/Modules/Visits/Enums/JobType.php').sort(), [...GET_VISITS.type].sort());
  assert.match(ruleFor('per_page'), new RegExp(`'min:${GET_VISITS.perPage.min}'.*'max:${GET_VISITS.perPage.max}'`));

  const ruleNames = [...rules.matchAll(/^\s*'(\w+)' => \[/gm)].map((match) => match[1]);
  const mirrored = [...GET_VISITS.freeForm, 'orderBy', 'direction', 'status', 'type', 'per_page'];
  assert.deepEqual([...ruleNames].sort(), [...mirrored].sort());
});

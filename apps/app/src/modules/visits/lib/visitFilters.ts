// The narrow entry point: this module is tested under node, without the UI
import { JOB_TYPES } from '@servexa/shared/service-requests';
import type { VisitStatus, VisitType } from '../types';

/**
 * The visits screen's search and filters, kept in the URL so the home
 * screen can link to a filtered view and back returns to the same one.
 * Independent of React, so it can be tested on its own.
 */

export const VISIT_STATUSES: readonly VisitStatus[] = ['unscheduled', 'scheduled', 'in_progress', 'completed', 'skipped'];
export const VISIT_TYPES: readonly VisitType[] = JOB_TYPES;

/**
 * Every orderBy the app sends to GET /visits. action: awaiting a date, then
 * booked by date, then done (newest first).
 */
export const VISIT_ORDER_BY = ['scheduled_at', 'action'] as const;
export type VisitOrderBy = (typeof VISIT_ORDER_BY)[number];

/** Rows per page on the visits screen; the API caps per_page at 50. */
export const VISITS_PAGE_SIZE = 20;

export interface VisitFilters {
  search: string;
  status: VisitStatus | '';
  type: VisitType | '';
  /** YYYY-MM-DD, inclusive. */
  from: string;
  to: string;
  /** A customer id, as text. */
  customer: string;
}

export const NO_FILTERS: VisitFilters = { search: '', status: '', type: '', from: '', to: '', customer: '' };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Anything malformed in the URL is dropped rather than sent. */
export function filtersFromParams(params: URLSearchParams): VisitFilters {
  const status = params.get('status') ?? '';
  const type = params.get('type') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const customer = params.get('customer') ?? '';
  return {
    search: (params.get('q') ?? '').slice(0, 255),
    status: (VISIT_STATUSES as readonly string[]).includes(status) ? (status as VisitStatus) : '',
    type: (VISIT_TYPES as readonly string[]).includes(type) ? (type as VisitType) : '',
    from: DATE.test(from) ? from : '',
    to: DATE.test(to) ? to : '',
    customer: /^\d+$/.test(customer) ? customer : '',
  };
}

export function filtersToParams(filters: VisitFilters): URLSearchParams {
  const params = new URLSearchParams();
  const entries: Array<[string, string]> = [
    ['q', filters.search.trim()],
    ['status', filters.status],
    ['type', filters.type],
    ['from', filters.from],
    ['to', filters.to],
    ['customer', filters.customer],
  ];
  for (const [name, value] of entries) {
    if (value) {
      params.set(name, value);
    }
  }
  return params;
}

/** How many filters are on, the search aside (it has its own field). */
export function activeFilterCount(filters: VisitFilters): number {
  return [filters.status, filters.type, filters.from || filters.to, filters.customer].filter(Boolean).length;
}

/**
 * The API query: the server searches, filters, orders (what needs action
 * first) and counts; the screen never sorts or counts a loaded page.
 */
export function visitsQuery(filters: VisitFilters): Record<string, string> & { orderBy: VisitOrderBy } {
  const query: Record<string, string> & { orderBy: VisitOrderBy } = { orderBy: 'action' };
  const search = filters.search.trim();
  if (search) {
    query.search = search;
  }
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.type) {
    query.type = filters.type;
  }
  if (filters.from) {
    query.scheduled_from = filters.from;
  }
  if (filters.to) {
    query.scheduled_to = filters.to;
  }
  if (filters.customer) {
    query.customer_id = filters.customer;
  }
  return query;
}

/**
 * The history screen's query: one date range, newest first (the last visit
 * is the one most often looked up), in the API's default order.
 */
export function visitHistoryQuery(from: string, to: string): { scheduled_from: string; scheduled_to: string; direction: 'desc' } {
  return { scheduled_from: from, scheduled_to: to, direction: 'desc' };
}

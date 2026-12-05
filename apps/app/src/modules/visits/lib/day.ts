import type { Visit, VisitStatus } from '../types';

/**
 * How the day reads on the phone, independent of React: queued work the
 * server has not confirmed yet already counts, so an engineer who arrived or
 * finished offline sees that, marked as waiting to send.
 */

export interface QueuedState {
  arrivedAt?: string | null;
  completed?: boolean;
  /** Something for this visit is queued and not refused. */
  waiting?: boolean;
}

export interface DayVisit {
  visit: Visit;
  status: VisitStatus;
  arrivedAt: string | null;
  /** Something about this visit is still on the phone only. */
  pending: boolean;
}

export interface ArrangedDay {
  /** Under way, or else the next one to go to: shown first and larger. */
  primary: DayVisit | null;
  /** The other open visits, in time order. */
  upcoming: DayVisit[];
  /** Completed or skipped: one line each, at the bottom. */
  done: DayVisit[];
  total: number;
  completed: number;
  /** The day's visits by state, queued work included: the home screen's breakdown. */
  counts: Record<VisitStatus, number>;
}

export function withQueued(visit: Visit, queued: QueuedState | undefined): DayVisit {
  if (!queued) {
    return { visit, status: visit.status, arrivedAt: visit.arrived_at ?? null, pending: false };
  }
  const arrivedAt = visit.arrived_at ?? queued.arrivedAt ?? null;
  let status: VisitStatus = visit.status;
  if (queued.completed && status !== 'skipped') {
    status = 'completed';
  } else if (queued.arrivedAt && status === 'scheduled') {
    status = 'in_progress';
  }
  return { visit, status, arrivedAt, pending: queued.waiting === true };
}

const byTime = (a: DayVisit, b: DayVisit) =>
  (a.visit.scheduled_at ?? '').localeCompare(b.visit.scheduled_at ?? '') || a.visit.id - b.visit.id;

export function arrangeDay(visits: readonly Visit[], queued: ReadonlyMap<number, QueuedState>): ArrangedDay {
  const day = visits.map((visit) => withQueued(visit, queued.get(visit.id))).sort(byTime);
  const open = day.filter((item) => item.status === 'scheduled' || item.status === 'in_progress');
  const done = day.filter((item) => item.status === 'completed' || item.status === 'skipped');
  const primary = open.find((item) => item.status === 'in_progress') ?? open[0] ?? null;

  return {
    primary,
    upcoming: open.filter((item) => item !== primary),
    done,
    total: day.length,
    completed: day.filter((item) => item.status === 'completed').length,
    counts: countStatuses(day),
  };
}

function countStatuses(day: readonly DayVisit[]): Record<VisitStatus, number> {
  const counts: Record<VisitStatus, number> = { unscheduled: 0, scheduled: 0, in_progress: 0, completed: 0, skipped: 0 };
  for (const item of day) {
    counts[item.status] += 1;
  }
  return counts;
}

export type DayPart = 'morning' | 'afternoon' | 'evening';

/** Which greeting the hour calls for: morning until noon, afternoon until five. */
export function dayPart(hour: number): DayPart {
  if (hour >= 5 && hour < 12) {
    return 'morning';
  }
  return hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
}

/** Scheduled time has passed. */
export function isOverdue(scheduledAt: string | null, now: Date = new Date()): boolean {
  // Without a date it cannot be late: it is awaiting scheduling
  return scheduledAt !== null && new Date(scheduledAt).getTime() < now.getTime();
}

/** A tel: link the dialler accepts: digits and a leading +. */
export function telHref(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/[^\d+]/g, '');
  return digits.replace(/\+/g, '').length >= 3 ? `tel:${digits}` : null;
}

/** Directions to the customer: the address, then city and governorate, as one search. */
type Place = { address?: string | null; city?: string | null; governorate?: string | null } | null | undefined;

/** Street, city, governorate: empty parts dropped, and a city named like its governorate said once. */
export function addressParts(customer: Place): string[] {
  if (!customer) {
    return [];
  }
  return [customer.address, customer.city, customer.governorate]
    .map((part) => (part ?? '').trim())
    .filter((part, index, all) => part !== '' && all.indexOf(part) === index);
}

export function mapsHref(customer: Place): string | null {
  const parts = addressParts(customer);
  return parts.length > 0
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(', '))}`
    : null;
}

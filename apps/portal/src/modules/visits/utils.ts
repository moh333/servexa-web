import {
  formatNumber,
  interpolate,
  parseLocalDateKey,
  type Locale,
  type ParsedApiError,
} from '@servexa/shared';
import type { VisitStatusValue } from './types';

interface DurationLabels {
  durationHoursMinutes: string;
  durationMinutes: string;
}

/** "2h 15m" style; null when the visit has no measurable duration. */
export function formatDuration(
  minutes: number | null | undefined,
  labels: DurationLabels,
  locale: Locale,
): string | null {
  if (minutes === null || minutes === undefined || minutes < 0) {
    return null;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return interpolate(labels.durationMinutes, { m: formatNumber(rest, locale) });
  }
  return interpolate(labels.durationHoursMinutes, {
    h: formatNumber(hours, locale),
    m: formatNumber(rest, locale),
  });
}

/** Start of a local calendar day (YYYY-MM-DD) as a UTC ISO timestamp. */
export function localDayStartIso(key: string): string {
  return parseLocalDateKey(key).toISOString();
}

/** End of a local calendar day (YYYY-MM-DD) as a UTC ISO timestamp. */
export function localDayEndIso(key: string): string {
  const date = parseLocalDateKey(key);
  date.setHours(23, 59, 59, 999);
  return date.toISOString();
}

/** Shift a YYYY-MM-DD key by whole days in local time. */
export function shiftDateKey(key: string, days: number): string {
  const date = parseLocalDateKey(key);
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Edit and reassign make sense until the visit is finished. */
export function isVisitOpen(status: VisitStatusValue | string): boolean {
  return status === 'unscheduled' || status === 'scheduled' || status === 'in_progress';
}

/** Statuses the API lets a visit move to "skipped" from. */
export function canSkipVisit(status: VisitStatusValue | string): boolean {
  return status === 'scheduled' || status === 'in_progress';
}

/** A field's 422 messages joined, or undefined. */
export function fieldErrorFrom(
  apiError: ParsedApiError | null,
  key: string,
): string | undefined {
  const list = apiError?.errors?.[key];
  return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
}

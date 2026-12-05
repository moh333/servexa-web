/** Choices for the time between one booked device and the next. */
export const INTERVAL_OPTIONS: readonly number[] = [0, 30, 45, 60, 90, 120, 180];

export const DEFAULT_INTERVAL_MINUTES = 60;

/**
 * When each visit will be, as the server will set them: the first at
 * `first` (local `YYYY-MM-DDTHH:mm`), each next one `intervalMinutes`
 * later. Empty when no time is chosen.
 */
export function plannedTimes(first: string, count: number, intervalMinutes: number): Date[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(first);
  if (!match || count < 1) {
    return [];
  }
  const [, year, month, day, hour, minute] = match.map(Number);
  return Array.from({ length: count }, (_, position) => new Date(year, month - 1, day, hour, minute + position * intervalMinutes));
}

/** "2026-11" as the month's name in the locale, for "due in …". */
export function monthLabel(dueMonth: string | null, locale: string): string | null {
  const match = /^(\d{4})-(\d{2})$/.exec(dueMonth ?? '');
  if (!match) {
    return null;
  }
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' }).format(
    new Date(Number(match[1]), Number(match[2]) - 1, 1),
  );
}

/**
 * How many days ahead a contract counts as expiring: the tenant's
 * contract_alert_days, which the server sends with the devices list and
 * uses for the "expiring" segment. Remembered, so the labels are right
 * before the first answer and offline.
 */
const STORAGE_KEY = 'servexa_contract_alert_days';

/** Only until the server has said otherwise once: the setting's own default. */
export const DEFAULT_ALERT_DAYS = 30;

export function rememberedAlertDays(): number {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(stored) && stored > 0 ? stored : DEFAULT_ALERT_DAYS;
  } catch {
    return DEFAULT_ALERT_DAYS;
  }
}

export function rememberAlertDays(days: unknown): number | null {
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 1) {
    return null;
  }
  try {
    localStorage.setItem(STORAGE_KEY, String(days));
  } catch {
    // ignore storage errors
  }
  return days;
}

export type UrgencyGroup = 'expired' | 'within_week' | 'within_window' | 'later';

/** Which urgency group a contract with this many days left falls in. */
export function urgencyGroup(daysRemaining: number, alertDays: number): UrgencyGroup {
  if (daysRemaining < 0) {
    return 'expired';
  }
  if (daysRemaining <= Math.min(7, alertDays)) {
    return 'within_week';
  }
  return daysRemaining <= alertDays ? 'within_window' : 'later';
}

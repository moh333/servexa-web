import {
  formatMonth as sharedFormatMonth,
  formatNumber,
  interpolate,
  selectPlural,
  type Dictionary,
  type Locale,
  type StaffAbility,
} from '@servexa/shared';
import type { ImportRejection } from './types';

/** Importing writes customers, devices and contracts, so it needs all three. */
export const IMPORT_ABILITIES: readonly StaffAbility[] = [
  'manage_customers',
  'manage_contracts',
  'manage_devices',
];

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export const ACCEPTED_EXTENSIONS = ['xlsx', 'xls', 'csv'] as const;

/** "2026-11" -> the month name and year in the UI language. */
export function formatMonth(periodMonth: string, locale: Locale): string {
  return sharedFormatMonth(periodMonth, locale) || periodMonth;
}

export function formatFileSize(bytes: number, locale: Locale): string {
  if (bytes >= 1024 * 1024) {
    return `${formatNumber(Math.round((bytes / (1024 * 1024)) * 10) / 10, locale)} MB`;
  }
  return `${formatNumber(Math.max(1, Math.round(bytes / 1024)), locale)} KB`;
}

/** The plural counts joined into one phrase, leaving out kinds with none. */
export function createdItems(
  counts: { customers: number; devices: number; contracts: number },
  forms: Dictionary['portal']['imports']['preview'],
  locale: Locale,
  separator: string,
): string {
  return [
    counts.customers > 0 ? selectPlural(forms.customersCount, counts.customers, locale) : null,
    counts.devices > 0 ? selectPlural(forms.devicesCount, counts.devices, locale) : null,
    counts.contracts > 0 ? selectPlural(forms.contractsCount, counts.contracts, locale) : null,
  ]
    .filter(Boolean)
    .join(separator);
}

/** The statement shown before the import button. */
export function importStatement(
  counts: { customers: number; devices: number; contracts: number },
  forms: Dictionary['portal']['imports']['preview'],
  locale: Locale,
  separator: string,
): string {
  const items = createdItems(counts, forms, locale, separator);
  const template =
    counts.customers === 0 && counts.devices === 0 ? forms.statementNothingNew : forms.statement;
  return interpolate(template, { items });
}

/** The extra data a 422 from the import API carries. */
export function rejectionOf(err: unknown): ImportRejection {
  const data = (err as { response?: { data?: unknown } } | null)?.response?.data;
  return data && typeof data === 'object' ? (data as ImportRejection) : {};
}

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

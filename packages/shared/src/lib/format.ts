import type { Dictionary, Locale } from '../i18n';

export interface PluralForms {
  one: string;
  two: string;
  few: string;
  many: string;
  other: string;
}

/**
 * The BCP 47 tag every formatter uses. Latin digits in both languages
 * (-u-nu-latn): Arabic keeps its month names, day periods and ordering,
 * but 30 is written 30, not as Arabic-Indic digits.
 */
export function localeTag(locale: Locale): string {
  return locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US-u-nu-latn';
}

export function formatNumber(value: number, locale: Locale): string {
  try {
    return new Intl.NumberFormat(localeTag(locale)).format(value);
  } catch {
    return String(value);
  }
}

export function formatDate(
  value: string | null | undefined,
  locale: Locale,
): string {
  if (!value) {
    return '';
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return value;
  }
}

export function interpolate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

export function selectPlural(
  forms: PluralForms,
  count: number,
  locale: Locale,
): string {
  let category: Intl.LDMLPluralRule = 'other';
  try {
    category = new Intl.PluralRules(localeTag(locale)).select(count);
  } catch {
    category = 'other';
  }

  const template = category === 'zero' ? forms.other : forms[category];
  return interpolate(template, { n: formatNumber(count, locale) });
}

export function formatTime(
  value: string | null | undefined,
  locale: Locale,
): string {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return value;
  }
}

/** "2026-11" as the month's name and year; '' when it is not a month. */
export function formatMonth(value: string | null | undefined, locale: Locale): string {
  const match = /^(\d{4})-(\d{2})$/.exec(value ?? '');
  if (!match) {
    return '';
  }
  try {
    return new Intl.DateTimeFormat(localeTag(locale), { month: 'long', year: 'numeric' }).format(
      new Date(Number(match[1]), Number(match[2]) - 1, 1),
    );
  } catch {
    return value ?? '';
  }
}

export function formatDateTime(
  value: string | null | undefined,
  locale: Locale,
): string {
  if (!value) {
    return '';
  }
  return `${formatDate(value, locale)} ${formatTime(value, locale)}`;
}

/** A device's serial as text, or "no serial number" for one recorded without. */
export function serialText(value: string | null | undefined, t: Pick<Dictionary, 'devices'>): string {
  const serial = (value ?? '').trim();
  return serial || t.devices.noSerial;
}

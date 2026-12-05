import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDate, formatMonth, formatNumber, formatTime, localeTag, selectPlural, serialText } from '../src/lib/format.ts';
import { memoryClear, memoryGet, memorySet } from '../src/lib/memoryCache.ts';

const ARABIC_INDIC = /[٠-٩۰-۹]/;

test('numbers, dates and times use Latin digits in Arabic, keeping Arabic words', () => {
  assert.equal(localeTag('ar'), 'ar-EG-u-nu-latn');
  assert.equal(formatNumber(30, 'ar'), '30');
  assert.equal(formatNumber(1234567, 'ar').replace(/\D/g, ''), '1234567');

  const date = formatDate('2026-12-05', 'ar');
  assert.doesNotMatch(date, ARABIC_INDIC);
  assert.match(date, /5/);
  assert.match(date, /2026/);
  assert.match(date, /[؀-ۿ]/, 'the month stays in Arabic');

  const time = formatTime('2026-12-05T10:30:00', 'ar');
  assert.doesNotMatch(time, ARABIC_INDIC);
  assert.match(time, /10:30/);

  const month = formatMonth('2026-11', 'ar');
  assert.doesNotMatch(month, ARABIC_INDIC);
  assert.match(month, /2026/);
  assert.equal(formatMonth('not a month', 'ar'), '');

  const forms = { one: 'زيارة واحدة', two: 'زيارتان', few: '{n} زيارات', many: '{n} زيارة', other: '{n} زيارة' };
  assert.equal(selectPlural(forms, 30, 'ar'), '30 زيارة');
  assert.equal(selectPlural(forms, 3, 'ar'), '3 زيارات');
  assert.equal(formatNumber(30, 'en'), '30');
});

test('a device without a serial says so rather than showing nothing', () => {
  const t = { devices: { noSerial: 'بدون رقم تسلسلي' } } as Parameters<typeof serialText>[1];
  assert.equal(serialText('SN-1', t), 'SN-1');
  assert.equal(serialText(null, t), 'بدون رقم تسلسلي');
  assert.equal(serialText('  ', t), 'بدون رقم تسلسلي');
});

test('the memory cache keeps the latest value per key and empties at sign-out', () => {
  memoryClear();
  memorySet('a', [1]);
  memorySet('a', [2]);
  assert.deepEqual(memoryGet('a'), [2]);
  assert.equal(memoryGet(null), undefined);
  memoryClear();
  assert.equal(memoryGet('a'), undefined);
});

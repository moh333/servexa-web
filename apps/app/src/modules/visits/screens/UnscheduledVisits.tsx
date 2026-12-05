import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CalendarClock, CalendarPlus, CheckCircle2, Phone, RefreshCw, WifiOff } from 'lucide-react';
import {
  BottomSheet,
  Button,
  DateTimePicker,
  Spinner,
  apiError,
  formatDateTime,
  formatNumber,
  formatTime,
  interpolate,
  localDateTimeToIso,
  selectPlural,
  useForegroundPush,
  useLocale,
  type ParsedApiError,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { AppHeader } from '../../../app/AppHeader';
import { scheduleVisits } from '../api/visits.api';
import { useUnscheduledVisits } from '../hooks/useVisitData';
import { telHref } from '../lib/day';
import { DEFAULT_INTERVAL_MINUTES, INTERVAL_OPTIONS, monthLabel, plannedTimes } from '../lib/scheduling';
import type { UnscheduledGroup } from '../types';
import '../visits.css';

/**
 * The month's periodic work, assigned without dates: he calls each
 * hospital, agrees a day, and books its devices in one go. Grouped by
 * customer for that reason. Scheduling chooses when, never what.
 */
export function UnscheduledVisits() {
  const { locale, t } = useLocale();
  const ta = t.field.awaiting;
  const { data, loading, error, savedAt, refresh } = useUnscheduledVisits();
  const [booking, setBooking] = useState<UnscheduledGroup | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useForegroundPush((push) => {
    if (push.type.startsWith('visit')) {
      refresh();
    }
  });

  const groups = data?.groups ?? [];

  return (
    <div className="field-screen">
      <AppHeader title={ta.title} />

      <main className="field-body">
        <div className="field-intro">
          <p className="field-intro__text">{ta.intro}</p>
          <button
            type="button"
            className="field-icon-button"
            onClick={refresh}
            disabled={loading}
            aria-label={t.field.today.refresh}
            title={t.field.today.refresh}
          >
            <RefreshCw size={20} strokeWidth={1.75} className={loading ? 'field-spin' : undefined} />
          </button>
        </div>

        {done ? (
          <p className="field-alert field-alert--success" role="status">
            <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="field-alert__text">{done}</span>
          </p>
        ) : null}

        {error && savedAt ? (
          <p className="field-offline-copy" role="status">
            <WifiOff size={16} strokeWidth={1.75} aria-hidden="true" />
            {interpolate(t.field.today.offlineCopy, { time: formatTime(savedAt, locale) })}
          </p>
        ) : null}

        {!data && loading ? (
          <div className="field-center">
            <Spinner size="lg" label={t.dashboard.loading} />
          </div>
        ) : !data && error ? (
          <div className="field-empty" role="alert">
            <AlertTriangle size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="field-empty__title">{ta.loadFailed}</p>
            <Button variant="secondary" onClick={refresh} icon={<RefreshCw size={16} strokeWidth={1.75} />}>
              {t.dashboard.retry}
            </Button>
          </div>
        ) : groups.length === 0 ? (
          <div className="field-empty">
            <CalendarClock size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="field-empty__title">{ta.emptyTitle}</p>
            <p className="field-empty__text">{ta.emptyDescription}</p>
          </div>
        ) : (
          <ul className="field-awaiting">
            {groups.map((group) => (
              <li key={group.customer.id ?? 'none'}>
                <CustomerGroup
                  group={group}
                  onSchedule={() => {
                    setDone(null);
                    setBooking(group);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </main>

      {booking ? (
        <ScheduleSheet
          group={booking}
          offline={Boolean(error)}
          onClose={() => setBooking(null)}
          onScheduled={(count) => {
            setDone(
              interpolate(ta.scheduledDone, {
                devices: selectPlural(ta.devices, count, locale),
                customer: booking.customer.name ?? ta.unknownCustomer,
              }),
            );
            setBooking(null);
            refresh();
          }}
        />
      ) : null}

      <AppNav active="home" />
    </div>
  );
}

function CustomerGroup({ group, onSchedule }: { group: UnscheduledGroup; onSchedule: () => void }) {
  const { locale, t } = useLocale();
  const ta = t.field.awaiting;
  const tel = telHref(group.customer.phone);
  const due = monthLabel(group.visits[0]?.due_month ?? null, locale);

  return (
    <section className="field-card field-awaiting__group" aria-label={group.customer.name ?? ta.unknownCustomer}>
      <header className="field-awaiting__head">
        <div className="field-awaiting__who">
          <h2 className="field-awaiting__customer">{group.customer.name ?? ta.unknownCustomer}</h2>
          <p className="field-awaiting__meta">
            {selectPlural(ta.devices, group.visits.length, locale)}
            {group.customer.city ? ` · ${group.customer.city}` : ''}
            {due ? ` · ${interpolate(ta.dueMonth, { month: due })}` : ''}
          </p>
        </div>
        {tel ? (
          <a className="field-awaiting__call" href={tel} aria-label={`${ta.call} ${group.customer.phone ?? ''}`}>
            <Phone size={18} strokeWidth={1.75} aria-hidden="true" />
            <span dir="ltr">{group.customer.phone}</span>
          </a>
        ) : (
          <span className="field-awaiting__nophone">{ta.noPhone}</span>
        )}
      </header>

      <ul className="field-awaiting__devices">
        {group.visits.map((visit) => (
          <li key={visit.id} className="field-awaiting__device">
            <span className="field-awaiting__device-name">{visit.device.name ?? '—'}</span>
            <span className="field-awaiting__device-facts">
              <span>
                {ta.serial}: <bdi dir="ltr">{visit.device.serial_number ?? '—'}</bdi>
              </span>
              <span>
                {ta.contract}: {visit.contract ? <bdi dir="ltr">{visit.contract.reference}</bdi> : ta.noContract}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <Button variant="primary" fullWidth onClick={onSchedule} icon={<CalendarPlus size={18} strokeWidth={1.75} />}>
        {ta.schedule}
      </Button>
    </section>
  );
}

function ScheduleSheet({
  group,
  offline,
  onClose,
  onScheduled,
}: {
  group: UnscheduledGroup;
  offline: boolean;
  onClose: () => void;
  onScheduled: (count: number) => void;
}) {
  const { locale, t } = useLocale();
  const ta = t.field.awaiting;
  const [when, setWhen] = useState<string>('');
  const [included, setIncluded] = useState<Set<number>>(() => new Set(group.visits.map((visit) => visit.id)));
  const [interval, setIntervalMinutes] = useState<number>(DEFAULT_INTERVAL_MINUTES);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // In the order listed, as the server will space them
  const chosen = group.visits.filter((visit) => included.has(visit.id)).map((visit) => visit.id);
  const times = useMemo(() => plannedTimes(when, chosen.length, interval), [when, chosen.length, interval]);

  const toggle = (id: number) => {
    setIncluded((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const intervalLabel = (minutes: number): string =>
    minutes === 0
      ? ta.intervalNone
      : minutes % 60 === 0
        ? interpolate(ta.intervalHours, { n: formatNumber(minutes / 60, locale) })
        : interpolate(ta.intervalMinutes, { n: formatNumber(minutes, locale) });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!when) {
      setProblem(ta.whenRequired);
      return;
    }
    if (chosen.length === 0) {
      setProblem(ta.pickOne);
      return;
    }
    setProblem(null);
    setSaving(true);
    try {
      await scheduleVisits(chosen, localDateTimeToIso(when), interval);
      onScheduled(chosen.length);
    } catch (err: unknown) {
      setError(apiError(err, offline ? ta.needsConnection : undefined));
    } finally {
      setSaving(false);
    }
  };

  const formId = `schedule-${group.customer.id ?? 'none'}`;

  return (
    <BottomSheet
      open
      title={interpolate(ta.sheetTitle, { customer: group.customer.name ?? ta.unknownCustomer })}
      closeLabel={t.field.visit.back}
      onClose={onClose}
      footer={
        <Button type="submit" form={formId} variant="primary" fullWidth loading={saving} icon={<CalendarPlus size={18} strokeWidth={1.75} />}>
          {saving ? ta.saving : ta.confirm}
        </Button>
      }
    >
      <form id={formId} className="field-schedule-sheet" onSubmit={(event) => void submit(event)} noValidate>
        {error ? (
          <div className="field-alert field-alert--error" role="alert">
            <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="field-alert__text">{error.message}</span>
          </div>
        ) : null}

        <DateTimePicker
          label={ta.when}
          value={when}
          onChange={setWhen}
          dateLabel={ta.date}
          timeLabel={ta.time}
          error={problem === ta.whenRequired ? problem : error?.errors?.scheduled_at?.join(' ')}
          required
          disabled={saving}
          minuteStep={15}
        />

        <fieldset className="field-schedule-sheet__devices">
          <legend className="field-input__label">{ta.include}</legend>
          {group.visits.map((visit, index) => {
            const position = chosen.indexOf(visit.id);
            return (
              <label key={visit.id} className="field-check">
                <input type="checkbox" checked={included.has(visit.id)} onChange={() => toggle(visit.id)} disabled={saving} />
                <span className="field-check__text">
                  <span>{visit.device.name ?? `#${index + 1}`}</span>
                  <bdi dir="ltr" className="field-check__sub">
                    {visit.device.serial_number}
                  </bdi>
                </span>
                {position >= 0 && times[position] ? (
                  <span className="field-check__time">{formatTime(times[position].toISOString(), locale)}</span>
                ) : null}
              </label>
            );
          })}
          {problem === ta.pickOne ? <span className="field-input__error">{problem}</span> : null}
        </fieldset>

        <label className="field-input">
          <span className="field-input__label">{ta.interval}</span>
          <select value={interval} onChange={(event) => setIntervalMinutes(Number(event.target.value))} disabled={saving || chosen.length < 2}>
            {INTERVAL_OPTIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {intervalLabel(minutes)}
              </option>
            ))}
          </select>
        </label>

        {times.length > 1 ? (
          <p className="field-schedule-sheet__plan">
            {interpolate(ta.plan, {
              first: formatDateTime(times[0].toISOString(), locale),
              last: formatTime(times[times.length - 1].toISOString(), locale),
            })}
          </p>
        ) : null}
      </form>
    </BottomSheet>
  );
}

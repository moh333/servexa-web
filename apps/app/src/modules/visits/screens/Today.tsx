import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarCheck, CalendarClock, ChevronLeft, ChevronRight, MapPin, Navigation, Phone, RefreshCw, WifiOff } from 'lucide-react';
import {
  Button,
  PushOffBanner,
  Spinner,
  formatDate,
  formatNumber,
  formatTime,
  interpolate,
  debugPush,
  selectPlural,
  useForegroundPush,
  useLocale,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { useQueuedByVisit } from '../../../offline/useOutbox';
import { VisitStateChip } from '../components/VisitStateChip';
import { useTodayVisits, useUnscheduledVisits } from '../hooks/useVisitData';
import { addressParts, arrangeDay, isOverdue, mapsHref, telHref, type DayVisit } from '../lib/day';
import '../visits.css';
import { AppHeader } from '../../../app/AppHeader';

/**
 * The home screen: today's visits. At 9am, without a tap, it says what is
 * next, where and for whom.
 */
export function Today() {
  const { locale, t } = useLocale();
  const tt = t.field.today;
  const { data, loading, error, savedAt, refresh: refreshToday } = useTodayVisits();
  const awaiting = useUnscheduledVisits();
  const refresh = () => {
    refreshToday();
    awaiting.refresh();
  };
  // A visit assigned while the list is open appears without a pull-to-refresh
  useForegroundPush((push) => {
    const refreshes = push.type.startsWith('visit') || push.type === 'summary';
    debugPush('today: push', { type: push.type, refreshes });
    if (refreshes) {
      refresh();
    }
  });
  const { queued } = useQueuedByVisit();
  const day = useMemo(() => arrangeDay(data ?? [], queued), [data, queued]);
  const [today] = useState<string>(() => new Date().toISOString());

  return (
    <div className="field-screen">
      <AppHeader title={tt.title} />

      <main className="field-body">
        <div className="field-intro">
          <p className="field-intro__text">{formatDate(today, locale)}</p>
          <button
            type="button"
            className="field-icon-button"
            onClick={refresh}
            disabled={loading}
            aria-label={tt.refresh}
            title={tt.refresh}
          >
            <RefreshCw size={20} strokeWidth={1.75} className={loading ? 'field-spin' : undefined} />
          </button>
        </div>

        <PushOffBanner />

        <AwaitingEntry total={awaiting.data?.total ?? 0} />

        {data && day.total > 0 ? (
          <p className="field-day-summary">
            {selectPlural(tt.visits, day.total, locale)}
            {' · '}
            {interpolate(tt.completed, { n: formatNumber(day.completed, locale) })}
          </p>
        ) : null}

        {error && savedAt ? (
          <p className="field-offline-copy" role="status">
            <WifiOff size={16} strokeWidth={1.75} aria-hidden="true" />
            {interpolate(tt.offlineCopy, { time: formatTime(savedAt, locale) })}
          </p>
        ) : null}

        {!data && loading ? (
          <div className="field-center">
            <Spinner size="lg" label={t.dashboard.loading} />
          </div>
        ) : !data && error ? (
          <div className="field-empty" role="alert">
            <AlertTriangle size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="field-empty__title">{error}</p>
            <Button variant="secondary" onClick={refresh} icon={<RefreshCw size={16} strokeWidth={1.75} />}>
              {t.dashboard.retry}
            </Button>
          </div>
        ) : day.total === 0 ? (
          <div className="field-empty">
            <CalendarCheck size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="field-empty__title">{tt.emptyTitle}</p>
            <p className="field-empty__text">{tt.emptyDescription}</p>
          </div>
        ) : (
          <>
            {day.primary ? <PrimaryVisit item={day.primary} /> : null}

            {day.upcoming.length > 0 ? (
              <section className="field-section" aria-label={tt.later}>
                <h2 className="field-section__title">{tt.later}</h2>
                <ul className="field-list">
                  {day.upcoming.map((item) => (
                    <li key={item.visit.id}>
                      <VisitRow item={item} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {day.done.length > 0 ? (
              <section className="field-section" aria-label={tt.done}>
                <h2 className="field-section__title">{tt.done}</h2>
                <ul className="field-list field-list--done">
                  {day.done.map((item) => (
                    <li key={item.visit.id}>
                      <Link to={`/visits/${item.visit.id}`} className="field-done-row">
                        <span className="field-done-row__time">{formatTime(item.visit.scheduled_at, locale)}</span>
                        <span className="field-done-row__name">{item.visit.customer?.name ?? item.visit.device?.name}</span>
                        <VisitStateChip status={item.status} pending={item.pending} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </main>

      <AppNav active="home" />
    </div>
  );
}

function PrimaryVisit({ item }: { item: DayVisit }) {
  const { locale, t } = useLocale();
  const tt = t.field.today;
  const { visit } = item;
  const tel = telHref(visit.customer?.phone);
  const maps = mapsHref(visit.customer);
  const address = addressParts(visit.customer).join(t.field.listSeparator);

  return (
    <article className="field-primary">
      <Link to={`/visits/${visit.id}`} className="field-primary__main">
        <div className="field-primary__head">
          <span className="field-primary__label">{item.status === 'in_progress' ? tt.current : tt.next}</span>
          <VisitStateChip status={item.status} overdue={isOverdue(visit.scheduled_at)} pending={item.pending} />
        </div>
        <p className="field-primary__time">{formatTime(visit.scheduled_at, locale)}</p>
        <h2 className="field-primary__customer">{visit.customer?.name ?? t.field.visit.noValue}</h2>
        <p className="field-primary__device">
          <bdi>{visit.device?.name}</bdi>
          {visit.device?.serial_number ? (
            <>
              {' · '}
              <bdi dir="ltr">{visit.device.serial_number}</bdi>
            </>
          ) : null}
        </p>
        <p className="field-primary__type">{visit.type_label}</p>
        {address ? (
          <p className="field-primary__line">
            <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{address}</span>
          </p>
        ) : null}
        {visit.customer?.phone ? (
          <p className="field-primary__line">
            <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="field-ltr">{visit.customer.phone}</span>
          </p>
        ) : null}
      </Link>
      {tel || maps ? (
        <div className="field-primary__actions">
          {tel ? (
            <a href={tel} className="field-action">
              <Phone size={18} strokeWidth={1.75} aria-hidden="true" />
              {tt.call}
            </a>
          ) : null}
          {maps ? (
            <a href={maps} target="_blank" rel="noopener noreferrer" className="field-action">
              <Navigation size={18} strokeWidth={1.75} aria-hidden="true" />
              {tt.directions}
            </a>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function VisitRow({ item }: { item: DayVisit }) {
  const { locale } = useLocale();
  const { visit } = item;

  return (
    <Link to={`/visits/${visit.id}`} className="field-row">
      <span className="field-row__time">{formatTime(visit.scheduled_at, locale)}</span>
      <span className="field-row__body">
        <span className="field-row__customer">{visit.customer?.name}</span>
        <span className="field-row__device">
          <bdi>{visit.device?.name}</bdi>
          {visit.device?.serial_number ? <>{' · '}<bdi dir="ltr">{visit.device.serial_number}</bdi></> : null}
        </span>
        <span className="field-row__meta">
          <span>{visit.type_label}</span>
          <VisitStateChip status={item.status} overdue={isOverdue(visit.scheduled_at)} pending={item.pending} />
        </span>
      </span>
    </Link>
  );
}

/** The month's visits still without a date, with their count: there only while there are some. */
function AwaitingEntry({ total }: { total: number }) {
  const { dir, locale, t } = useLocale();
  if (total < 1) {
    return null;
  }
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <Link to="/visits/unscheduled" className="field-awaiting-entry">
      <CalendarClock size={22} strokeWidth={1.75} aria-hidden="true" />
      <span className="field-awaiting-entry__text">
        <span className="field-awaiting-entry__title">{selectPlural(t.field.awaiting.homeEntry, total, locale)}</span>
        <span className="field-awaiting-entry__hint">{t.field.awaiting.homeEntryHint}</span>
      </span>
      <Chevron size={20} strokeWidth={1.75} aria-hidden="true" />
    </Link>
  );
}

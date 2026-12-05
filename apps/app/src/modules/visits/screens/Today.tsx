import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import {
  Avatar,
  Button,
  PushOffBanner,
  SerialNumber,
  formatDate,
  formatNumber,
  formatTime,
  interpolate,
  debugPush,
  selectPlural,
  toLocalDateKey,
  useAuthContext,
  useForegroundPush,
  useLocale,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { AppHeader } from '../../../app/AppHeader';
import { useQueuedByVisit } from '../../../offline/useOutbox';
import { VisitStateChip } from '../components/VisitStateChip';
import { useTodayVisits, useUnscheduledVisits } from '../hooks/useVisitData';
import { addressParts, arrangeDay, dayPart, isOverdue, mapsHref, telHref, type DayVisit } from '../lib/day';
import { filtersToParams, NO_FILTERS } from '../lib/visitFilters';
import type { VisitStatus } from '../types';
import '../visits.css';

/** The day's states, in the order the breakdown shows them. */
const BREAKDOWN: readonly VisitStatus[] = ['completed', 'in_progress', 'scheduled', 'skipped'];

/** The visits screen, filtered to today (and to a state, if given). */
function todayLink(today: string, status: VisitStatus | '' = ''): string {
  return `/visits?${filtersToParams({ ...NO_FILTERS, status, from: today, to: today }).toString()}`;
}

/**
 * The home screen: what an engineer opens the app to find out. Who and
 * when, how the day is going, what is next (with the call and the way
 * there), and what is still waiting for a date.
 */
export function Today() {
  const { locale, t } = useLocale();
  const tt = t.field.today;
  const th = t.field.home;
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
  const [now] = useState<Date>(() => new Date());
  const todayKey = toLocalDateKey(now);
  const awaitingTotal = awaiting.data?.total ?? 0;

  return (
    <div className="field-screen">
      <AppHeader title={tt.title} />

      <main className="field-body">
        <Greeting now={now} loading={loading} onRefresh={refresh} />

        <PushOffBanner />

        <div className="field-home-figures">
          <Link to={todayLink(todayKey)} className="field-figure">
            <span className="field-figure__label">{th.todayFigure}</span>
            <span className="field-figure__value" dir="ltr">
              {data ? `${formatNumber(day.completed, locale)} / ${formatNumber(day.total, locale)}` : '—'}
            </span>
            <span
              className="field-figure__bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={day.total}
              aria-valuenow={day.completed}
              aria-label={interpolate(th.todayProgress, { done: formatNumber(day.completed, locale), total: formatNumber(day.total, locale) })}
            >
              <span className="field-figure__fill" style={{ inlineSize: `${day.total > 0 ? (day.completed / day.total) * 100 : 0}%` }} />
            </span>
          </Link>
          <Link to="/visits/unscheduled" className={`field-figure${awaitingTotal > 0 ? ' field-figure--attention' : ''}`}>
            <span className="field-figure__label">{th.awaitingFigure}</span>
            <span className="field-figure__value">
              {awaiting.data ? (awaitingTotal > 0 ? formatNumber(awaitingTotal, locale) : th.awaitingNone) : '—'}
            </span>
            <CalendarClock size={18} strokeWidth={1.75} className="field-figure__icon" aria-hidden="true" />
          </Link>
        </div>

        <section className="field-section" aria-label={th.breakdown}>
          <h2 className="field-section__title">{th.breakdown}</h2>
          <ul className="field-breakdown">
            {BREAKDOWN.map((status) => (
              <li key={status}>
                <Link to={todayLink(todayKey, status)} className={`field-breakdown__item field-breakdown__item--${status}`}>
                  <span className="field-breakdown__count">{data ? formatNumber(day.counts[status], locale) : '—'}</span>
                  <span className="field-breakdown__label">{t.field.state[status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {error && savedAt ? (
          <p className="field-offline-copy" role="status">
            <WifiOff size={16} strokeWidth={1.75} aria-hidden="true" />
            {interpolate(tt.offlineCopy, { time: formatTime(savedAt, locale) })}
          </p>
        ) : null}

        <section className="field-section" aria-label={th.todayVisits}>
          <div className="field-section__head">
            <h2 className="field-section__title">{th.todayVisits}</h2>
            <Link to={todayLink(todayKey)} className="field-section__link">
              {th.viewAll}
            </Link>
          </div>

          {!data && loading ? (
            <div className="field-home-skeleton" aria-busy="true" aria-label={t.dashboard.loading}>
              <span className="ui-skeleton field-home-skeleton__hero" />
              <span className="ui-skeleton field-home-skeleton__row" />
              <span className="ui-skeleton field-home-skeleton__row" />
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
            <div className="field-card field-nothing">
              <CalendarCheck size={28} strokeWidth={1.75} aria-hidden="true" />
              <p className="field-empty__title">{th.nothingTitle}</p>
              {awaitingTotal > 0 ? (
                <>
                  <p className="field-empty__text">{selectPlural(th.nothingAwaiting, awaitingTotal, locale)}</p>
                  <Link to="/visits/unscheduled" className="field-action field-action--primary">
                    <CalendarClock size={18} strokeWidth={1.75} aria-hidden="true" />
                    {th.openAwaiting}
                  </Link>
                </>
              ) : (
                <p className="field-empty__text">{th.nothingDescription}</p>
              )}
            </div>
          ) : (
            <>
              {day.primary ? <PrimaryVisit item={day.primary} /> : null}

              {day.upcoming.length > 0 ? (
                <ul className="field-list" aria-label={tt.later}>
                  {day.upcoming.map((item) => (
                    <li key={item.visit.id}>
                      <VisitRow item={item} />
                    </li>
                  ))}
                </ul>
              ) : null}

              {day.done.length > 0 ? (
                <details className="field-done">
                  <summary className="field-done__summary">
                    <span>{interpolate(th.doneToggle, { n: formatNumber(day.done.length, locale) })}</span>
                    <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" className="field-done__chevron" />
                  </summary>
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
                </details>
              ) : null}
            </>
          )}
        </section>
      </main>

      <AppNav active="home" />
    </div>
  );
}

/** Avatar, a greeting for the time of day, name, role and today's date. */
function Greeting({ now, loading, onRefresh }: { now: Date; loading: boolean; onRefresh: () => void }) {
  const { locale, t } = useLocale();
  const { user } = useAuthContext();
  const greeting = t.field.home.greeting[dayPart(now.getHours())];

  return (
    <div className="field-greeting">
      <Avatar name={user?.name ?? ''} src={user?.avatar_url} size="lg" />
      <div className="field-greeting__text">
        <p className="field-greeting__hello">{greeting}</p>
        <p className="field-greeting__name">{user?.name}</p>
        <p className="field-greeting__meta">
          {user?.role_label ? `${user.role_label} · ` : ''}
          {formatDate(now.toISOString(), locale)}
        </p>
      </div>
      <button
        type="button"
        className="field-icon-button"
        onClick={onRefresh}
        disabled={loading}
        aria-label={t.field.today.refresh}
        title={t.field.today.refresh}
      >
        <RefreshCw size={20} strokeWidth={1.75} className={loading ? 'field-spin' : undefined} />
      </button>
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
          {' · '}
          <SerialNumber value={visit.device?.serial_number} />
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
  const { dir, locale } = useLocale();
  const { visit } = item;
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <Link to={`/visits/${visit.id}`} className="field-row">
      <span className="field-row__time">{formatTime(visit.scheduled_at, locale)}</span>
      <span className="field-row__body">
        <span className="field-row__customer">{visit.customer?.name}</span>
        <span className="field-row__device">
          <bdi>{visit.device?.name}</bdi>
          {' · '}
          <SerialNumber value={visit.device?.serial_number} />
        </span>
        <span className="field-row__meta">
          <span>{visit.type_label}</span>
          <VisitStateChip status={item.status} overdue={isOverdue(visit.scheduled_at)} pending={item.pending} />
        </span>
      </span>
      <Chevron size={18} strokeWidth={1.75} aria-hidden="true" className="field-row__chevron" />
    </Link>
  );
}

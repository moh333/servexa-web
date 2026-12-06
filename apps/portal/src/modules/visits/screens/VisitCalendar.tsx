import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  UserRound,
  X,
} from 'lucide-react';
import {
  Button,
  Card,
  EngineerBadge,
  EngineerDot,
  PageHeader,
  Select,
  StatusBadge,
  formatDate,
  formatNumber,
  formatTime,
  interpolate,
  isoToLocalDateKey,
  localeTag,
  toLocalDateKey,
  useLocale,
  type Locale,
} from '@servexa/shared';
import { VisitsNav } from '../components/VisitsNav';
import { useEngineers } from '../hooks/useEngineers';
import { useTenantSettings } from '../../settings';
import { useVisitCalendar } from '../hooks/useVisitCalendar';
import type { ScheduleVisit } from '../types';
import '../visits.css';

/** Until the tenant's setting loads: Saturday in Arabic (Egypt), Sunday in English. */
function defaultWeekStart(locale: Locale): number {
  return locale === 'ar' ? 6 : 0;
}

interface MonthGrid {
  days: Date[];
  from: string;
  to: string;
}

/** Whole weeks covering the month: at most 42 days, inside the API's 62. */
/** weekStart: the first day of the week, 0 = Sunday. */
function buildMonthGrid(year: number, month: number, weekStart: number): MonthGrid {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() - weekStart + 7) % 7;
  const start = new Date(year, month, 1 - offset);
  const last = new Date(year, month + 1, 0);
  const totalDays = Math.ceil((offset + last.getDate()) / 7) * 7;

  const days: Date[] = [];
  for (let i = 0; i < totalDays; i += 1) {
    days.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }

  return {
    days,
    from: toLocalDateKey(days[0] ?? first),
    to: toLocalDateKey(days[days.length - 1] ?? last),
  };
}

interface EngineerGroup {
  id: number;
  name: string;
  count: number;
}

function groupByEngineer(visits: readonly ScheduleVisit[]): EngineerGroup[] {
  const map = new Map<number, EngineerGroup>();
  for (const visit of visits) {
    const existing = map.get(visit.engineer_id);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(visit.engineer_id, {
        id: visit.engineer_id,
        name: visit.engineer_name ?? `#${visit.engineer_id}`,
        count: 1,
      });
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function VisitCalendar() {
  const { locale, dir, t } = useLocale();
  const weekStart = useTenantSettings()?.week_starts_on ?? defaultWeekStart(locale);
  const tc = t.portal.visits.calendar;
  const [now] = useState<Date>(() => new Date());
  const [cursor, setCursor] = useState<{ year: number; month: number }>({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [engineerFilter, setEngineerFilter] = useState<number | ''>('');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const { engineers } = useEngineers();

  const grid = useMemo(
    () => buildMonthGrid(cursor.year, cursor.month, weekStart),
    [cursor.year, cursor.month, weekStart],
  );
  const { visits, loading, error } = useVisitCalendar(
    grid.from,
    grid.to,
    engineerFilter,
  );

  const visitsByDay = useMemo(() => {
    const map = new Map<string, ScheduleVisit[]>();
    for (const visit of visits) {
      const key = isoToLocalDateKey(visit.scheduled_at);
      const list = map.get(key);
      if (list) {
        list.push(visit);
      } else {
        map.set(key, [visit]);
      }
    }
    return map;
  }, [visits]);

  const legend = useMemo(() => groupByEngineer(visits), [visits]);

  const tag = localeTag(locale);
  const monthTitle = new Intl.DateTimeFormat(tag, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(cursor.year, cursor.month, 1));
  const weekdayFormatter = new Intl.DateTimeFormat(tag, { weekday: 'short' });
  const weekdays = grid.days.slice(0, 7).map((d) => weekdayFormatter.format(d));
  const todayKey = toLocalDateKey(now);

  const moveMonth = (delta: number) => {
    setSelectedDay(null);
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const selectedVisits = selectedDay ? (visitsByDay.get(selectedDay) ?? []) : [];
  const isCurrentMonth =
    cursor.year === now.getFullYear() && cursor.month === now.getMonth();

  return (
    <div className="portal-visits-screen">
      <PageHeader title={tc.title} subtitle={tc.subtitle} />
      <VisitsNav />

      <section className="portal-visits-daybar" aria-label={tc.title}>
        <div className="portal-visits-daybar__nav">
          <Button
            variant="secondary"
            size="md"
            iconOnly
            icon={<PrevIcon size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => moveMonth(-1)}
            aria-label={tc.previousMonth}
          />
          <h2 className="portal-visit-calendar__title" aria-live="polite">
            {monthTitle}
          </h2>
          <Button
            variant="secondary"
            size="md"
            iconOnly
            icon={<NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => moveMonth(1)}
            aria-label={tc.nextMonth}
          />
          <Button
            type="button"
            variant="ghost"
            disabled={isCurrentMonth}
            onClick={() => {
              setSelectedDay(null);
              setCursor({ year: now.getFullYear(), month: now.getMonth() });
            }}
          >
            {tc.thisMonth}
          </Button>
        </div>
        <div className="portal-visits-toolbar__filter">
          <Select
            aria-label={t.portal.visits.filters.engineer}
            value={engineerFilter === '' ? '' : String(engineerFilter)}
            onChange={(e) =>
              setEngineerFilter(e.target.value ? Number(e.target.value) : '')
            }
            leadingIcon={<UserRound size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.visits.filters.allEngineers}</option>
            {engineers.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        </div>
      </section>

      {error ? (
        <Card className="portal-module-empty" role="alert">
          <span className="portal-module-empty__icon portal-module-empty__icon--danger">
            <AlertTriangle size={24} strokeWidth={1.75} />
          </span>
          <p className="portal-module-empty__title">{error}</p>
        </Card>
      ) : null}

      <div className="portal-visit-calendar-layout">
        <Card className="portal-visit-calendar" aria-busy={loading || undefined}>
          <div className="portal-visit-calendar__weekdays" aria-hidden="true">
            {weekdays.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
          <div className="portal-visit-calendar__grid" role="grid">
            {grid.days.map((day) => {
              const key = toLocalDateKey(day);
              const dayVisits = visitsByDay.get(key) ?? [];
              const groups = groupByEngineer(dayVisits);
              const outside = day.getMonth() !== cursor.month;
              const dateLabel = formatDate(key, locale);
              const classes = [
                'portal-visit-calendar__day',
                outside ? 'portal-visit-calendar__day--outside' : '',
                key === todayKey ? 'portal-visit-calendar__day--today' : '',
                key === selectedDay ? 'portal-visit-calendar__day--selected' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  className={classes}
                  aria-pressed={key === selectedDay}
                  aria-label={`${interpolate(tc.openDay, { date: dateLabel })}${
                    dayVisits.length > 0 ? ` (${formatNumber(dayVisits.length, locale)})` : ''
                  }`}
                  onClick={() => setSelectedDay(key === selectedDay ? null : key)}
                >
                  <span className="portal-visit-calendar__num">
                    {formatNumber(day.getDate(), locale)}
                  </span>
                  {groups.length > 0 ? (
                    <span className="portal-visit-calendar__dots">
                      {groups.slice(0, 6).map((g) => (
                        <EngineerDot key={g.id} engineerId={g.id} name={g.name} />
                      ))}
                      {groups.length > 6 ? (
                        <span className="portal-visit-calendar__more">
                          {interpolate(tc.more, {
                            n: formatNumber(groups.length - 6, locale),
                          })}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                  {dayVisits.length > 0 ? (
                    <span className="portal-visit-calendar__count">
                      {formatNumber(dayVisits.length, locale)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {legend.length > 0 ? (
            <div className="portal-visit-calendar__legend">
              <span className="portal-visit-calendar__legend-title">{tc.legend}</span>
              <ul>
                {legend.map((g) => (
                  <li key={g.id}>
                    <EngineerDot engineerId={g.id} name={g.name} />
                    <span>{g.name}</span>
                    <span className="portal-muted-text">
                      {formatNumber(g.count, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        {selectedDay ? (
          <Card className="portal-visit-daypanel">
            <header className="portal-visit-daypanel__head">
              <h3 className="portal-section-title">
                {interpolate(tc.dayTitle, { date: formatDate(selectedDay, locale) })}
              </h3>
              <Button
                variant="secondary"
                size="md"
                iconOnly
                icon={<X size={18} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => setSelectedDay(null)}
                aria-label={tc.closeDay}
              />
            </header>
            {selectedVisits.length === 0 ? (
              <p className="portal-tab-empty">{tc.noVisitsDay}</p>
            ) : (
              <ol className="portal-visit-daypanel__list">
                {selectedVisits.map((visit) => (
                  <li key={visit.id}>
                    <Link to={`/visits/${visit.id}`} className="portal-visit-dayrow">
                      <span className="portal-visit-dayrow__time">
                        {formatTime(visit.scheduled_at, locale)}
                      </span>
                      <span className="portal-visit-dayrow__body">
                        <span className="portal-visit-dayrow__customer">
                          {visit.customer_name ?? t.portal.common.notSpecified}
                        </span>
                        <span className="portal-visit-dayrow__device">
                          {visit.device_name ?? t.portal.common.notSpecified}
                        </span>
                        <EngineerBadge
                          engineerId={visit.engineer_id}
                          name={visit.engineer_name ?? `#${visit.engineer_id}`}
                          size="sm"
                          showName
                        />
                      </span>
                      <StatusBadge
                        status={visit.status}
                        label={visit.status_label ?? t.portal.visits.statuses[visit.status]}
                      />
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}

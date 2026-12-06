import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Clock, MapPin, SkipForward } from 'lucide-react';
import {
  EngineerBadge,
  formatNumber,
  formatTime,
  interpolate,
  selectPlural,
  useLocale,
} from '@servexa/shared';
import type { BoardColumn, ScheduleVisit } from '../../visits/types';
import type { DashboardToday } from '../types';

const STATE_ICONS = {
  unscheduled: CalendarClock,
  scheduled: Clock,
  in_progress: MapPin,
  completed: CheckCircle2,
  skipped: SkipForward,
} as const;

/** A visit is late when it is still only scheduled after its time. */
function isLate(visit: ScheduleVisit, now: number): boolean {
  return visit.status === 'scheduled' && new Date(visit.scheduled_at).getTime() < now;
}

interface DayCounts {
  total: number;
  done: number;
  onSite: number;
  toCome: number;
  late: number;
  skipped: number;
}

/**
 * The day's visits split by where they stand right now. Lateness needs each
 * visit's time, which only the board carries; without the board nothing is
 * counted as late and the verdict falls back to progress alone.
 */
function countDay(today: DashboardToday, board: BoardColumn[] | null, now: number): DayCounts {
  const late = board
    ? board.reduce((sum, column) => sum + column.visits.filter((v) => isLate(v, now)).length, 0)
    : 0;
  return {
    total: today.visits_total,
    done: today.visits_completed,
    onSite: today.visits_in_progress,
    toCome: Math.max(0, today.visits_scheduled - late),
    late,
    skipped: today.visits_skipped,
  };
}

const SEGMENTS = ['done', 'onSite', 'late', 'toCome', 'skipped'] as const;

interface TodaySummaryProps {
  today: DashboardToday;
  board: BoardColumn[] | null;
  /** When the board was loaded, in ms: lateness is judged at that moment. */
  now: number;
}

/**
 * "Are we on track today?" answered in one line, then the day as a single
 * segmented rule whose legend carries the supporting numbers.
 */
export function TodaySummary({ today, board, now }: TodaySummaryProps) {
  const { locale, t } = useLocale();
  const td = t.portal.dashboard.today;
  const n = (value: number) => formatNumber(value, locale);
  const counts = countDay(today, board, now);
  const empty = counts.total === 0;

  const tone = empty ? 'quiet' : counts.late > 0 ? 'late' : 'ok';
  const verdict = empty
    ? td.verdict.empty
    : counts.late > 0
      ? selectPlural(td.verdict.late, counts.late, locale)
      : counts.done + counts.skipped >= counts.total
        ? td.verdict.allDone
        : td.verdict.onSchedule;

  return (
    <section className={`portal-today portal-today--${tone}`} aria-labelledby="dash-today-title">
      <div className="portal-today__lead">
        <h2 id="dash-today-title" className="portal-today__eyebrow">
          {td.title}
        </h2>
        <p className="portal-today__verdict" aria-live="polite">
          {verdict}
        </p>
        {empty ? (
          <p className="portal-today__detail">{td.emptyHint}</p>
        ) : (
          <p className="portal-today__detail">
            <span className="portal-today__progress">
              {interpolate(td.progress, { done: n(counts.done), total: n(counts.total) })}
            </span>
            <span className="portal-today__engineers">
              {interpolate(td.engineers, {
                working: n(today.engineers_working),
                idle: n(today.engineers_idle),
              })}
            </span>
          </p>
        )}
      </div>

      {empty ? null : (
        <div className="portal-today__day">
          <div
            className="portal-dayrule"
            role="img"
            aria-label={interpolate(td.progressLabel, {
              done: n(counts.done),
              onSite: n(counts.onSite),
              toCome: n(counts.toCome),
              late: n(counts.late),
              skipped: n(counts.skipped),
            })}
          >
            {SEGMENTS.map((segment) =>
              counts[segment] > 0 ? (
                <span
                  key={segment}
                  className={`portal-dayrule__part portal-dayrule__part--${segment}`}
                  style={{ flexGrow: counts[segment] }}
                />
              ) : null,
            )}
          </div>
          <ul className="portal-dayrule__legend">
            {SEGMENTS.map((segment) => (
              <li
                key={segment}
                className={`portal-dayrule__key portal-dayrule__key--${segment}${
                  counts[segment] === 0 ? ' portal-dayrule__key--zero' : ''
                }`}
              >
                <span className="portal-dayrule__swatch" aria-hidden="true" />
                <span className="portal-dayrule__count" data-numeric>
                  {n(counts[segment])}
                </span>
                <span className="portal-dayrule__name">{td.segments[segment]}</span>
              </li>
            ))}
          </ul>
          {counts.late > 0 ? <p className="portal-today__hint">{td.lateHint}</p> : null}
        </div>
      )}
    </section>
  );
}

interface DayBoardProps {
  /** The application's today, YYYY-MM-DD. */
  date: string;
  board: BoardColumn[] | null;
  boardError: string | null;
  /** When the board was loaded, in ms. */
  now: number;
}

/** Each engineer's day as a row of time chips: the detail behind the verdict. */
export function DayBoard({ date, board, boardError, now }: DayBoardProps) {
  const { locale, t } = useLocale();
  const td = t.portal.dashboard.today;

  const stateLabel = (visit: ScheduleVisit) =>
    visit.status === 'in_progress' && visit.arrived_at
      ? interpolate(t.portal.visits.board.states.arrived, {
          time: formatTime(visit.arrived_at, locale),
        })
      : (visit.status_label ?? t.portal.visits.statuses[visit.status]);

  return (
    <section className="portal-dash-section" aria-labelledby="dash-board-title">
      <div className="portal-dash-section__head">
        <h2 id="dash-board-title" className="portal-dash-section__title">
          {td.boardTitle}
        </h2>
        <Link to="/visits/board" className="portal-dash-link">
          {td.openBoard}
        </Link>
      </div>

      <div className="portal-dash-panel">
        {boardError ? (
          <p className="portal-dash-quiet" role="alert">
            {boardError}
          </p>
        ) : board === null ? null : board.length === 0 ? (
          <p className="portal-dash-quiet">{td.noEngineers}</p>
        ) : (
          <ul className="portal-dash-board__rows">
            {board.map((column) => (
              <li key={column.engineer.id} className="portal-dash-board__row">
                <Link
                  to={`/visits/board?date=${date}&engineer=${column.engineer.id}`}
                  className="portal-dash-board__engineer"
                  aria-label={interpolate(td.openEngineerBoard, {
                    name: column.engineer.name,
                  })}
                >
                  <EngineerBadge
                    engineerId={column.engineer.id}
                    name={column.engineer.name}
                    size="sm"
                    showName
                  />
                </Link>
                {column.visits.length === 0 ? (
                  <span className="portal-dash-board__none">{td.noVisits}</span>
                ) : (
                  <ol className="portal-dash-board__chips">
                    {column.visits.map((visit) => {
                      const late = isLate(visit, now);
                      const Icon = STATE_ICONS[visit.status] ?? Clock;
                      const customer = visit.customer_name ?? t.portal.common.notSpecified;
                      const device = visit.device_name ?? t.portal.common.notSpecified;
                      return (
                        <li key={visit.id}>
                          <Link
                            to={`/visits/${visit.id}`}
                            className={`portal-dash-chip portal-dash-chip--${late ? 'late' : visit.status}`}
                            aria-label={interpolate(td.chipLabel, {
                              time: formatTime(visit.scheduled_at, locale),
                              customer,
                              device,
                              state: late ? td.segments.late : stateLabel(visit),
                            })}
                            title={interpolate(td.chipTitle, { customer, device })}
                          >
                            <Icon size={13} strokeWidth={2} aria-hidden="true" />
                            <time dateTime={visit.scheduled_at}>
                              {formatTime(visit.scheduled_at, locale)}
                            </time>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Clock, MapPin, SkipForward } from 'lucide-react';
import {
  Card,
  EngineerBadge,
  formatNumber,
  formatTime,
  interpolate,
  useLocale,
} from '@servexa/shared';
import type { BoardColumn, ScheduleVisit } from '../../visits/types';
import type { DashboardToday } from '../types';
import { Figure } from './Figure';

const STATE_ICONS = {
  unscheduled: CalendarClock,
  scheduled: Clock,
  in_progress: MapPin,
  completed: CheckCircle2,
  skipped: SkipForward,
} as const;

interface TodayBandProps {
  today: DashboardToday;
  /** The application's today, YYYY-MM-DD. */
  date: string;
  board: BoardColumn[] | null;
  boardError: string | null;
}

export function TodayBand({ today, date, board, boardError }: TodayBandProps) {
  const { locale, t } = useLocale();
  const td = t.portal.dashboard.today;
  const n = (value: number) => formatNumber(value, locale);
  const empty = today.visits_total === 0;

  const stateLabel = (visit: ScheduleVisit) =>
    visit.status === 'in_progress' && visit.arrived_at
      ? interpolate(t.portal.visits.board.states.arrived, {
          time: formatTime(visit.arrived_at, locale),
        })
      : (visit.status_label ?? t.portal.visits.statuses[visit.status]);

  return (
    <section className="portal-dash-band" aria-labelledby="dash-today-title">
      <div className="portal-dash-band__head">
        <h2 id="dash-today-title" className="portal-dash-band__title">
          {td.title}
        </h2>
        <Link to="/visits/board" className="portal-entity-cell__link">
          {td.openBoard}
        </Link>
      </div>

      <div className="portal-figure-row">
        <Figure label={td.total} value={n(today.visits_total)} tone={empty ? 'muted' : 'default'} />
        <Figure label={td.scheduled} value={n(today.visits_scheduled)} />
        <Figure label={td.inProgress} value={n(today.visits_in_progress)} />
        <Figure label={td.completed} value={n(today.visits_completed)} />
        <Figure label={td.engineersWorking} value={n(today.engineers_working)} />
        <Figure label={td.engineersIdle} value={n(today.engineers_idle)} />
      </div>

      {empty ? <p className="portal-dash-empty-line">{td.emptyHint}</p> : null}
      {today.visits_skipped > 0 ? (
        <p className="portal-dash-note">
          {interpolate(td.skippedNote, { n: n(today.visits_skipped) })}
        </p>
      ) : null}

      <Card className="portal-dash-board">
        <h3 className="portal-dash-card-title">{td.boardTitle}</h3>
        {boardError ? (
          <p className="portal-dash-empty-line" role="alert">
            {boardError}
          </p>
        ) : board === null ? null : board.length === 0 ? (
          <p className="portal-dash-empty-line">{td.noEngineers}</p>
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
                      const Icon = STATE_ICONS[visit.status] ?? Clock;
                      return (
                        <li key={visit.id}>
                          <Link
                            to={`/visits/${visit.id}`}
                            className={`portal-dash-chip portal-dash-chip--${visit.status}`}
                            aria-label={interpolate(td.chipLabel, {
                              time: formatTime(visit.scheduled_at, locale),
                              customer: visit.customer_name ?? t.portal.common.notSpecified,
                              device: visit.device_name ?? t.portal.common.notSpecified,
                              state: stateLabel(visit),
                            })}
                            title={`${visit.customer_name ?? ''} · ${visit.device_name ?? ''}`}
                          >
                            <Icon size={13} strokeWidth={2} aria-hidden="true" />
                            <span>{formatTime(visit.scheduled_at, locale)}</span>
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
      </Card>
    </section>
  );
}

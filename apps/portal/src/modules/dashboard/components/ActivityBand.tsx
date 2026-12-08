import { formatNumber, interpolate, useLocale } from '@servexa/shared';
import { formatDuration } from '../../visits/utils';
import type { DashboardActivity, TrendWeek } from '../types';
import { TrendChart } from './TrendChart';

/** Periodic maintenance share of periodic maintenance + repair, in whole percent; null with no visits. */
function periodicShare(weeks: readonly TrendWeek[]): number | null {
  const periodic = weeks.reduce((sum, w) => sum + w.periodic_maintenance, 0);
  const repair = weeks.reduce((sum, w) => sum + w.repair, 0);
  const total = periodic + repair;
  return total === 0 ? null : Math.round((periodic / total) * 100);
}

interface ActivityBandProps {
  activity: DashboardActivity;
  weeks: readonly TrendWeek[];
}

/**
 * How the maintenance is working. The headline is the periodic maintenance share,
 * the one ratio that says whether planned work is keeping breakdowns down,
 * with its movement against the six weeks before.
 */
export function ActivityBand({ activity, weeks }: ActivityBandProps) {
  const { locale, t } = useLocale();
  const td = t.portal.dashboard;
  const ta = td.activity;
  const n = (value: number) => formatNumber(value, locale);
  const percent = (value: number | null) =>
    value === null ? td.notAvailable : interpolate(td.percent, { n: n(value) });

  const share = periodicShare(weeks);
  const half = Math.floor(weeks.length / 2);
  const before = periodicShare(weeks.slice(0, half));
  const recent = periodicShare(weeks.slice(half));
  const delta = before !== null && recent !== null ? recent - before : null;
  const empty = activity.visits_last_30_days === 0;

  return (
    <section className="portal-dash-section" aria-labelledby="dash-activity-title">
      <div className="portal-dash-section__head">
        <h2 id="dash-activity-title" className="portal-dash-section__title">
          {ta.title}
        </h2>
      </div>

      <div className="portal-dash-panel portal-activity">
        <div className="portal-activity__summary">
          <div className="portal-activity__headline">
            <span className="portal-activity__label">{ta.headline}</span>
            <span
              className={`portal-activity__share${share === null ? ' portal-activity__share--none' : ''}`}
              data-numeric
            >
              {percent(share)}
            </span>
            {delta !== null ? (
              <span
                className={`portal-activity__delta portal-activity__delta--${
                  delta > 0 ? 'up' : delta < 0 ? 'down' : 'level'
                }`}
              >
                {delta === 0
                  ? ta.delta.level
                  : interpolate(delta > 0 ? ta.delta.up : ta.delta.down, { n: n(Math.abs(delta)) })}
              </span>
            ) : null}
            <span className="portal-activity__meaning">
              {share === null ? ta.emptyHint : ta.meaning}
            </span>
          </div>

          <dl className="portal-activity__figures">
            <div>
              <dt>{ta.visits}</dt>
              <dd data-numeric>
                {n(activity.visits_last_30_days)}
                {empty ? null : (
                  <span className="portal-activity__sub">
                    {interpolate(ta.completedOf, {
                      completed: n(activity.visits_completed_last_30_days),
                    })}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>{ta.completionRate}</dt>
              <dd data-numeric>{percent(activity.completion_rate)}</dd>
            </div>
            <div>
              <dt>{ta.avgDuration}</dt>
              <dd data-numeric>
                {formatDuration(activity.avg_duration_minutes, t.portal.visits, locale) ??
                  td.notAvailable}
              </dd>
            </div>
            <div title={ta.repairVisitsPerRequestHint}>
              <dt>{ta.repairVisitsPerRequest}</dt>
              <dd data-numeric>
                {activity.repair_visits_per_request === null
                  ? td.notAvailable
                  : n(activity.repair_visits_per_request)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="portal-activity__chart">
          <h3 className="portal-activity__chart-title">{td.trend.title}</h3>
          <p className="portal-activity__chart-hint">{td.trend.subtitle}</p>
          <TrendChart weeks={weeks} />
        </div>
      </div>
    </section>
  );
}

import { useId, useState } from 'react';
import {
  formatNumber,
  interpolate,
  localeTag,
  parseLocalDateKey,
  useLocale,
} from '@servexa/shared';
import type { TrendWeek } from '../types';

const WIDTH = 640;
const HEIGHT = 230;
const PAD_TOP = 22;
/** Room under the lowest corrective bar for its label and the week labels. */
const PAD_BOTTOM = 44;
const PAD_SIDE = 8;
/** Gap between each bar and the shared baseline. */
const BASE_GAP = 1.5;
const CORNER = 3;

/** A rectangle with its two outer corners rounded: the end away from the baseline. */
function barPath(x: number, y: number, w: number, h: number, r: number, up: boolean): string {
  const radius = Math.max(0, Math.min(r, h, w / 2));
  if (up) {
    return [
      `M${x},${y + h}`,
      `L${x},${y + radius}`,
      `Q${x},${y} ${x + radius},${y}`,
      `L${x + w - radius},${y}`,
      `Q${x + w},${y} ${x + w},${y + radius}`,
      `L${x + w},${y + h}`,
      'Z',
    ].join(' ');
  }
  return [
    `M${x},${y}`,
    `L${x + w},${y}`,
    `L${x + w},${y + h - radius}`,
    `Q${x + w},${y + h} ${x + w - radius},${y + h}`,
    `L${x + radius},${y + h}`,
    `Q${x},${y + h} ${x},${y + h - radius}`,
    'Z',
  ].join(' ');
}

interface TrendChartProps {
  weeks: readonly TrendWeek[];
}

/**
 * Diverging weekly bars: preventive grows up from the baseline, corrective
 * hangs below it, so the split between the two is the shape of the chart.
 * Only what matters is labelled: the latest week's two values, and the
 * first and last weeks on the time axis. Every value is in the tooltip and
 * the table view. Built from SVG by hand: twelve bars need no library.
 */
export function TrendChart({ weeks }: TrendChartProps) {
  const { locale, dir, t } = useLocale();
  const tt = t.portal.dashboard.trend;
  const titleId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const rtl = dir === 'rtl';
  const plotWidth = WIDTH - PAD_SIDE * 2;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const slot = plotWidth / Math.max(weeks.length, 1);
  const barWidth = Math.min(28, slot * 0.56);

  const maxPreventive = Math.max(0, ...weeks.map((w) => w.preventive));
  const maxCorrective = Math.max(0, ...weeks.map((w) => w.corrective));
  const isEmpty = maxPreventive + maxCorrective === 0;
  // One scale for both directions, so a bar's length is comparable across the line
  const unit = isEmpty ? 0 : plotHeight / (maxPreventive + maxCorrective);
  const baseline = isEmpty ? PAD_TOP + plotHeight / 2 : PAD_TOP + maxPreventive * unit;
  // Time reads in the page direction: oldest week at the inline start
  const centerX = (index: number) =>
    PAD_SIDE + slot * ((rtl ? weeks.length - 1 - index : index) + 0.5);

  const n = (value: number) => formatNumber(value, locale);
  const weekFormatter = new Intl.DateTimeFormat(localeTag(locale), {
    day: 'numeric',
    month: 'short',
  });
  const weekLabel = (week: TrendWeek) => weekFormatter.format(parseLocalDateKey(week.week_start));
  const totalPreventive = weeks.reduce((sum, w) => sum + w.preventive, 0);
  const totalCorrective = weeks.reduce((sum, w) => sum + w.corrective, 0);
  const otherTotal = weeks.reduce((sum, w) => sum + w.other, 0);
  const lastIndex = weeks.length - 1;
  const active = activeIndex !== null ? weeks[activeIndex] : undefined;

  return (
    <div className="portal-trend">
      <ul className="portal-trend__legend">
        <li>
          <span className="portal-trend__swatch portal-trend__swatch--preventive" aria-hidden="true" />
          <span>{tt.preventive}</span>
          <span className="portal-trend__legend-total" data-numeric>
            {n(totalPreventive)}
          </span>
        </li>
        <li>
          <span className="portal-trend__swatch portal-trend__swatch--corrective" aria-hidden="true" />
          <span>{tt.corrective}</span>
          <span className="portal-trend__legend-total" data-numeric>
            {n(totalCorrective)}
          </span>
        </li>
      </ul>

      <div className="portal-trend__plot">
        <svg
          className="portal-trend__svg"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="group"
          aria-labelledby={titleId}
        >
          <title id={titleId}>{tt.chartLabel}</title>

          {weeks.map((week, index) => {
            const cx = centerX(index);
            const x = cx - barWidth / 2;
            const up = week.preventive * unit;
            const down = week.corrective * unit;
            const latest = index === lastIndex;
            const axisLabelled = index === 0 || latest;

            return (
              <g
                key={week.week_start}
                className={`portal-trend__bar${latest ? ' portal-trend__bar--latest' : ''}`}
                tabIndex={0}
                role="img"
                aria-label={interpolate(tt.barLabel, {
                  week: weekLabel(week),
                  preventive: n(week.preventive),
                  corrective: n(week.corrective),
                })}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex((current) => (current === index ? null : current))}
                onFocus={() => {
                  setActiveIndex(index);
                  setFocusedIndex(index);
                }}
                onBlur={() => {
                  setActiveIndex(null);
                  setFocusedIndex(null);
                }}
              >
                <rect
                  className="portal-trend__hit"
                  x={cx - slot / 2}
                  y={PAD_TOP}
                  width={slot}
                  height={plotHeight}
                />
                {week.preventive > 0 ? (
                  <path
                    className="portal-trend__segment portal-trend__segment--preventive"
                    d={barPath(x, baseline - up, barWidth, Math.max(1, up - BASE_GAP), CORNER, true)}
                  />
                ) : null}
                {week.corrective > 0 ? (
                  <path
                    className="portal-trend__segment portal-trend__segment--corrective"
                    d={barPath(x, baseline + BASE_GAP, barWidth, Math.max(1, down - BASE_GAP), CORNER, false)}
                  />
                ) : null}
                {latest && !isEmpty ? (
                  <g aria-hidden="true">
                    <text
                      className="portal-trend__value portal-trend__value--preventive"
                      x={cx}
                      y={baseline - up - 6}
                      textAnchor="middle"
                    >
                      {n(week.preventive)}
                    </text>
                    <text
                      className="portal-trend__value portal-trend__value--corrective"
                      x={cx}
                      y={baseline + down + 14}
                      textAnchor="middle"
                    >
                      {n(week.corrective)}
                    </text>
                  </g>
                ) : null}
                {focusedIndex === index ? (
                  <rect
                    className="portal-trend__focus"
                    x={cx - slot / 2 + 2}
                    y={PAD_TOP - 4}
                    width={slot - 4}
                    height={plotHeight + 8}
                    rx={6}
                  />
                ) : null}
                {axisLabelled ? (
                  <text
                    className="portal-trend__axis"
                    x={cx}
                    y={HEIGHT - 6}
                    textAnchor="middle"
                    aria-hidden="true"
                  >
                    {weekLabel(week)}
                  </text>
                ) : null}
              </g>
            );
          })}

          <line
            className="portal-trend__baseline"
            x1={PAD_SIDE}
            x2={WIDTH - PAD_SIDE}
            y1={baseline}
            y2={baseline}
            aria-hidden="true"
          />
        </svg>

        {active && activeIndex !== null ? (
          <div
            className="portal-trend__tooltip"
            data-edge={activeIndex === 0 ? 'start' : activeIndex === weeks.length - 1 ? 'end' : undefined}
            style={{ insetInlineStart: `${((rtl ? WIDTH - centerX(activeIndex) : centerX(activeIndex)) / WIDTH) * 100}%` }}
            aria-hidden="true"
          >
            <strong>{weekLabel(active)}</strong>
            <span>
              <span className="portal-trend__swatch portal-trend__swatch--preventive" />
              <span>{tt.preventive}</span>
              <span data-numeric>{n(active.preventive)}</span>
            </span>
            <span>
              <span className="portal-trend__swatch portal-trend__swatch--corrective" />
              <span>{tt.corrective}</span>
              <span data-numeric>{n(active.corrective)}</span>
            </span>
          </div>
        ) : null}

        {isEmpty ? <p className="portal-trend__empty">{tt.empty}</p> : null}
      </div>

      {otherTotal > 0 ? (
        <p className="portal-dash-quiet">{interpolate(tt.otherNote, { n: n(otherTotal) })}</p>
      ) : null}

      <details className="portal-trend__table">
        <summary>{tt.showTable}</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{tt.week}</th>
              <th scope="col" data-numeric>{tt.preventive}</th>
              <th scope="col" data-numeric>{tt.corrective}</th>
              <th scope="col" data-numeric>{tt.total}</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.week_start}>
                <th scope="row">{weekLabel(week)}</th>
                <td data-numeric>{n(week.preventive)}</td>
                <td data-numeric>{n(week.corrective)}</td>
                <td data-numeric>{n(week.preventive + week.corrective)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

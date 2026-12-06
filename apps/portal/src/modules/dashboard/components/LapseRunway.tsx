import { Link } from 'react-router-dom';
import {
  formatDate,
  formatNumber,
  interpolate,
  localeTag,
  parseLocalDateKey,
  selectPlural,
  useLocale,
} from '@servexa/shared';
import { shiftDateKey } from '../../visits/utils';
import type { AttentionContract } from '../types';

type Tier = 'thisWeek' | 'nextWeek' | 'later';

const TIERS: readonly Tier[] = ['thisWeek', 'nextWeek', 'later'];

function tierOf(days: number): Tier {
  if (days <= 6) return 'thisWeek';
  if (days <= 13) return 'nextWeek';
  return 'later';
}

interface LapseRunwayProps {
  contracts: readonly AttentionContract[];
  /** How many contracts lapse in the window in all, beyond those listed. */
  total: number;
  /** The tenant's alert window in days: the far end of the scale. */
  windowDays: number;
  /** The application's today, YYYY-MM-DD. */
  today: string;
  listError: string | null;
}

/**
 * Expiring contracts on a scale from today to the end of the alert window,
 * calibrated like the dial of the equipment the company services. Urgency
 * reads from position first (a contract three days out sits against the
 * "today" line), then mark weight, then wording, and colour last.
 */
export function LapseRunway({ contracts, total, windowDays, today, listError }: LapseRunwayProps) {
  const { locale, t } = useLocale();
  const te = t.portal.dashboard.attention.expiring;
  const n = (value: number) => formatNumber(value, locale);
  const span = Math.max(windowDays, 1);
  const weekday = new Intl.DateTimeFormat(localeTag(locale), { weekday: 'long' });

  const sorted = [...contracts].sort((a, b) => a.days_remaining - b.days_remaining);

  const when = (days: number): string => {
    if (days <= 0) return te.today;
    if (days === 1) return te.tomorrow;
    if (days <= 6) {
      return interpolate(te.weekday, {
        day: weekday.format(parseLocalDateKey(shiftDateKey(today, days))),
      });
    }
    return selectPlural(te.inDays, days, locale);
  };

  // Contracts lapsing the same day stack upward instead of hiding each other
  const seen = new Map<number, number>();
  const marks = sorted.map((contract) => {
    const day = Math.max(0, Math.min(contract.days_remaining, span));
    const stack = seen.get(day) ?? 0;
    seen.set(day, stack + 1);
    return { contract, day, stack, tier: tierOf(contract.days_remaining) };
  });

  const ticks = Array.from(new Set([0, 7, 14, span].filter((d) => d <= span)));

  return (
    <div className="portal-runway">
      <div className="portal-runway__head">
        <span className="portal-runway__count" data-numeric>
          {n(total)}
        </span>
        <div>
          <h3 className="portal-runway__title">{selectPlural(te.title, windowDays, locale)}</h3>
          <p className="portal-runway__hint">{te.hint}</p>
        </div>
      </div>

      <div className="portal-runway__scale" role="img" aria-label={te.scaleLabel}>
        <div className="portal-runway__track" aria-hidden="true">
          {/* The first week, the band where a call is already late */}
          <span
            className="portal-runway__week"
            style={{ inlineSize: `${(Math.min(7, span) / span) * 100}%` }}
          />
          {ticks.map((day) => (
            <span
              key={day}
              className={`portal-runway__tick${day === 0 ? ' portal-runway__tick--today' : ''}`}
              style={{ insetInlineStart: `${(day / span) * 100}%` }}
            >
              <span className="portal-runway__tick-label">
                {day === 0 ? te.scaleToday : selectPlural(te.scaleDays, day, locale)}
              </span>
            </span>
          ))}
          {marks.map(({ contract, day, stack, tier }) => (
            <span
              key={contract.id}
              className={`portal-runway__mark portal-runway__mark--${tier}`}
              style={{
                insetInlineStart: `${(day / span) * 100}%`,
                insetBlockEnd: `calc(50% + ${stack * 7}px)`,
              }}
              title={interpolate(te.markTitle, {
                customer: contract.customer_name ?? t.portal.common.notSpecified,
                when: when(contract.days_remaining),
              })}
            />
          ))}
        </div>
      </div>

      {listError ? (
        <p className="portal-dash-quiet" role="alert">
          {listError}
        </p>
      ) : sorted.length === 0 ? (
        <p className="portal-dash-quiet">{te.none}</p>
      ) : (
        <div className="portal-runway__groups">
          {TIERS.map((tier) => {
            const rows = sorted.filter((c) => tierOf(c.days_remaining) === tier);
            if (rows.length === 0) return null;
            return (
              <section key={tier} className={`portal-runway__group portal-runway__group--${tier}`}>
                <h4 className="portal-runway__group-title">{te.groups[tier]}</h4>
                <ul className="portal-attn-list">
                  {rows.map((contract) => (
                    <li key={contract.id}>
                      <Link to={`/contracts/${contract.id}`} className="portal-attn-row">
                        <span className="portal-attn-row__main">
                          <span className="portal-attn-row__primary">
                            {contract.customer_name ?? t.portal.common.notSpecified}
                          </span>
                          <span className="portal-attn-row__secondary">
                            <bdi className="portal-attn-row__ref">{contract.reference}</bdi>
                            <time dateTime={contract.ends_at}>
                              {formatDate(contract.ends_at, locale)}
                            </time>
                          </span>
                        </span>
                        <span className={`portal-attn-row__urgency portal-attn-row__urgency--${tier}`}>
                          {when(contract.days_remaining)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {total > sorted.length ? (
            <p className="portal-dash-quiet">
              {interpolate(te.showing, { shown: n(sorted.length), total: n(total) })}
            </p>
          ) : null}
        </div>
      )}

      {total > 0 ? (
        <Link to={`/contracts?expiring_within=${windowDays}`} className="portal-dash-link">
          {interpolate(te.all, { n: n(total) })}
        </Link>
      ) : null}
    </div>
  );
}

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import {
  formatDate,
  formatNumber,
  interpolate,
  selectPlural,
  useLocale,
} from '@servexa/shared';
import { shiftDateKey } from '../../visits/utils';
import type { DashboardAtRisk, DashboardAttention } from '../types';
import { LapseRunway } from './LapseRunway';

interface PromiseRow {
  key: number;
  to: string;
  primary: string;
  secondary: ReactNode;
  urgency: string;
  /** Three days or more: set heavier, so the worst stand out in the list. */
  severe: boolean;
}

interface PromiseListProps {
  count: number;
  title: string;
  hint: string;
  rows: PromiseRow[];
  allLabel: string;
  allTo: string;
  listError: string | null;
}

/** Broken promises: a figure, what it counts, and the worst items first. */
function PromiseList({ count, title, hint, rows, allLabel, allTo, listError }: PromiseListProps) {
  const { locale } = useLocale();
  const zero = count === 0;

  return (
    <section className={`portal-promise${zero ? ' portal-promise--zero' : ''}`}>
      <div className="portal-promise__head">
        <span className="portal-promise__count" data-numeric>
          {formatNumber(count, locale)}
        </span>
        <div>
          <h3 className="portal-promise__title">{title}</h3>
          <p className="portal-promise__hint">{hint}</p>
        </div>
      </div>
      {zero ? null : listError ? (
        <p className="portal-dash-quiet" role="alert">
          {listError}
        </p>
      ) : (
        <>
          <ul className="portal-attn-list">
            {rows.map((row) => (
              <li key={row.key}>
                <Link to={row.to} className="portal-attn-row">
                  <span className="portal-attn-row__main">
                    <span className="portal-attn-row__primary">{row.primary}</span>
                    <span className="portal-attn-row__secondary">{row.secondary}</span>
                  </span>
                  <span
                    className={`portal-attn-row__urgency portal-attn-row__urgency--${
                      row.severe ? 'severe' : 'late'
                    }`}
                  >
                    {row.urgency}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {count > rows.length ? (
            <Link to={allTo} className="portal-dash-link">
              {allLabel}
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}

interface AttentionBandProps {
  atRisk: DashboardAtRisk;
  attention: DashboardAttention | null;
  attentionError: string | null;
  /** The application's today, YYYY-MM-DD. */
  date: string;
  /** The tenant's contract alert window, in days. */
  alertDays: number;
}

/**
 * The band that justifies the product. Broken promises (overdue visits,
 * lapsed contracts) on one side; contracts about to lapse on the runway on
 * the other. With nothing at risk the band shrinks to a single calm line.
 */
export function AttentionBand({ atRisk, attention, attentionError, date, alertDays }: AttentionBandProps) {
  const { locale, t } = useLocale();
  const ta = t.portal.dashboard.attention;
  const n = (value: number) => formatNumber(value, locale);
  const notSpecified = t.portal.common.notSpecified;

  const clear =
    atRisk.visits_overdue === 0 &&
    atRisk.contracts_expired_uncovered === 0 &&
    atRisk.contracts_expiring_30 === 0;

  const uncovered =
    atRisk.devices_without_active_contract > 0 ? (
      <p className="portal-attention__foot">
        <span>{selectPlural(ta.uncovered.line, atRisk.devices_without_active_contract, locale)}</span>
        <Link to="/devices?warranty=none" className="portal-dash-link">
          {ta.uncovered.link}
        </Link>
      </p>
    ) : null;

  if (clear) {
    return (
      <section className="portal-attention portal-attention--clear" aria-labelledby="dash-attention-title">
        <div className="portal-attention__clear">
          <CircleCheck size={20} strokeWidth={1.75} aria-hidden="true" />
          <div>
            <h2 id="dash-attention-title" className="portal-attention__clear-title">
              {ta.clear}
            </h2>
            <p className="portal-attention__clear-hint">{ta.clearHint}</p>
          </div>
        </div>
        {uncovered}
      </section>
    );
  }

  const overdueRows: PromiseRow[] = [...(attention?.visits_overdue ?? [])]
    .sort((a, b) => b.days_overdue - a.days_overdue)
    .map((visit) => ({
      key: visit.id,
      to: `/visits/${visit.id}`,
      primary: visit.customer_name ?? notSpecified,
      secondary: (
        <>
          <span>{visit.device_name ?? notSpecified}</span>
          <span>{visit.engineer_name ?? notSpecified}</span>
        </>
      ),
      urgency: selectPlural(ta.overdue.late, visit.days_overdue, locale),
      severe: visit.days_overdue >= 3,
    }));

  const lapsedRows: PromiseRow[] = [...(attention?.contracts_expired_uncovered ?? [])]
    .sort((a, b) => a.days_remaining - b.days_remaining)
    .map((contract) => {
      const days = Math.abs(contract.days_remaining);
      return {
        key: contract.id,
        to: `/contracts/${contract.id}`,
        primary: contract.customer_name ?? notSpecified,
        secondary: (
          <>
            <bdi className="portal-attn-row__ref">{contract.reference}</bdi>
            <time dateTime={contract.ends_at}>{formatDate(contract.ends_at, locale)}</time>
          </>
        ),
        urgency: selectPlural(ta.lapsed.ago, days, locale),
        severe: days >= 3,
      };
    });

  return (
    <section className="portal-attention" aria-labelledby="dash-attention-title">
      <h2 id="dash-attention-title" className="portal-attention__title">
        {ta.title}
      </h2>

      <div className="portal-attention__body">
        <div className="portal-attention__promises">
          <PromiseList
            count={atRisk.visits_overdue}
            title={ta.overdue.title}
            hint={ta.overdue.hint}
            rows={overdueRows}
            allLabel={interpolate(ta.overdue.all, { n: n(atRisk.visits_overdue) })}
            allTo={`/visits?status=scheduled&scheduled_to=${shiftDateKey(date, -1)}`}
            listError={attentionError}
          />
          <PromiseList
            count={atRisk.contracts_expired_uncovered}
            title={ta.lapsed.title}
            hint={ta.lapsed.hint}
            rows={lapsedRows}
            allLabel={interpolate(ta.lapsed.all, { n: n(atRisk.contracts_expired_uncovered) })}
            allTo="/contracts?status=expired&unrenewed=1"
            listError={attentionError}
          />
        </div>

        <LapseRunway
          contracts={attention?.contracts_expiring_30 ?? []}
          total={atRisk.contracts_expiring_30}
          windowDays={alertDays}
          today={date}
          listError={attentionError}
        />
      </div>

      {uncovered}
    </section>
  );
}

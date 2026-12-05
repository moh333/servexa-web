import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CalendarX, Clock, ShieldAlert } from 'lucide-react';
import {
  Card,
  formatDate,
  formatNumber,
  interpolate,
  selectPlural,
  useLocale,
  serialText,
} from '@servexa/shared';
import { shiftDateKey } from '../../visits/utils';
import type { DashboardAtRisk, DashboardAttention } from '../types';

interface AttentionItem {
  key: number;
  to: string;
  primary: string;
  secondary: string;
  meta: string;
}

interface AttentionCardProps {
  icon: ReactNode;
  title: string;
  hint: string;
  count: number;
  items: AttentionItem[];
  viewAllTo: string;
  tone: 'danger' | 'warning' | 'neutral';
  listError: string | null;
}

function AttentionCard({
  icon,
  title,
  hint,
  count,
  items,
  viewAllTo,
  tone,
  listError,
}: AttentionCardProps) {
  const { locale, t } = useLocale();
  const ta = t.portal.dashboard.attention;
  const zero = count === 0;

  return (
    <Card
      className={`portal-attention-card ${zero ? 'portal-attention-card--clear' : `portal-attention-card--${tone}`}`}
    >
      <div className="portal-attention-card__head">
        <span className="portal-attention-card__icon" aria-hidden="true">
          {icon}
        </span>
        <span className="portal-attention-card__count">
          {formatNumber(count, locale)}
        </span>
      </div>
      <h3 className="portal-attention-card__title">{title}</h3>
      <p className="portal-attention-card__hint">{hint}</p>

      {zero ? (
        <p className="portal-attention-card__none">{ta.none}</p>
      ) : (
        <>
          {listError ? (
            <p className="portal-attention-card__none" role="alert">
              {listError}
            </p>
          ) : (
            <ul className="portal-attention-card__list">
              {items.map((item) => (
                <li key={item.key}>
                  <Link to={item.to} className="portal-attention-item">
                    <span className="portal-attention-item__primary">{item.primary}</span>
                    <span className="portal-attention-item__secondary">{item.secondary}</span>
                    <span className="portal-attention-item__meta">{item.meta}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to={viewAllTo} className="portal-attention-card__all">
            {ta.viewAll}
            {count > items.length ? ` (${formatNumber(count, locale)})` : ''}
          </Link>
        </>
      )}
    </Card>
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

/** Ordered by urgency: overdue visits, lapsed contracts, expiring, uncovered. */
export function AttentionBand({ atRisk, attention, attentionError, date, alertDays }: AttentionBandProps) {
  const { locale, t } = useLocale();
  const ta = t.portal.dashboard.attention;
  const n = (value: number) => formatNumber(value, locale);
  const notSpecified = t.portal.common.notSpecified;

  const contractItem = (
    contract: DashboardAttention['contracts_expiring_30'][number],
    meta: string,
  ): AttentionItem => ({
    key: contract.id,
    to: `/contracts/${contract.id}`,
    primary: contract.customer_name ?? notSpecified,
    secondary: `${contract.reference} · ${formatDate(contract.ends_at, locale)}`,
    meta,
  });

  return (
    <section className="portal-dash-band" aria-labelledby="dash-attention-title">
      <div className="portal-dash-band__head">
        <h2 id="dash-attention-title" className="portal-dash-band__title">
          {ta.title}
        </h2>
        <span className="portal-dash-band__subtitle">{ta.subtitle}</span>
      </div>

      <div className="portal-attention-grid">
        <AttentionCard
          icon={<CalendarClock size={20} strokeWidth={1.75} />}
          title={ta.overdue.title}
          hint={ta.overdue.hint}
          count={atRisk.visits_overdue}
          tone="danger"
          listError={attentionError}
          viewAllTo={`/visits?status=scheduled&scheduled_to=${shiftDateKey(date, -1)}`}
          items={(attention?.visits_overdue ?? []).map((visit) => ({
            key: visit.id,
            to: `/visits/${visit.id}`,
            primary: visit.customer_name ?? notSpecified,
            secondary: `${visit.device_name ?? notSpecified} · ${visit.engineer_name ?? notSpecified}`,
            meta: interpolate(ta.overdue.itemMeta, { days: n(visit.days_overdue) }),
          }))}
        />
        <AttentionCard
          icon={<CalendarX size={20} strokeWidth={1.75} />}
          title={ta.expired.title}
          hint={ta.expired.hint}
          count={atRisk.contracts_expired_uncovered}
          tone="danger"
          listError={attentionError}
          viewAllTo="/contracts?status=expired&unrenewed=1"
          items={(attention?.contracts_expired_uncovered ?? []).map((contract) =>
            contractItem(
              contract,
              interpolate(ta.expired.itemMeta, { days: n(Math.abs(contract.days_remaining)) }),
            ),
          )}
        />
        <AttentionCard
          icon={<Clock size={20} strokeWidth={1.75} />}
          title={selectPlural(ta.expiring.title, alertDays, locale)}
          hint={ta.expiring.hint}
          count={atRisk.contracts_expiring_30}
          tone="warning"
          listError={attentionError}
          viewAllTo={`/contracts?expiring_within=${alertDays}`}
          items={(attention?.contracts_expiring_30 ?? []).map((contract) =>
            contractItem(
              contract,
              contract.days_remaining <= 0
                ? ta.expiring.itemToday
                : interpolate(ta.expiring.itemMeta, { days: n(contract.days_remaining) }),
            ),
          )}
        />
        <AttentionCard
          icon={<ShieldAlert size={20} strokeWidth={1.75} />}
          title={ta.uncovered.title}
          hint={ta.uncovered.hint}
          count={atRisk.devices_without_active_contract}
          tone="neutral"
          listError={attentionError}
          viewAllTo="/devices?warranty=none"
          items={(attention?.devices_without_active_contract ?? []).map((device) => ({
            key: device.id,
            to: `/devices/${device.id}`,
            primary: device.name,
            secondary: serialText(device.serial_number, t),
            meta: device.customer_name ?? notSpecified,
          }))}
        />
      </div>
    </section>
  );
}

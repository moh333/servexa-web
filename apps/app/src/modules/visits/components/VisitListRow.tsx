import { memo } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { SerialNumber, formatDate, formatTime, useLocale, formatMonth, interpolate, contractLabel } from '@servexa/shared';
import { isOverdue } from '../lib/day';
import type { Visit } from '../types';
import { VisitStateChip } from './VisitStateChip';

/**
 * One visit in the visits screen: state, when (or awaiting scheduling),
 * customer, device with serial, contract. Every line is one line, so rows
 * are the same height and the long list can be windowed.
 * Memoised: rows re-render only when their own visit changes, not when the
 * list loads another page.
 */
export const VisitListRow = memo(function VisitListRow({ visit }: { visit: Visit }) {
  const { locale, t } = useLocale();
  const tv = t.field.visits;

  return (
    <Link to={`/visits/${visit.id}`} className="field-vrow">
      <span className="field-vrow__top">
        <VisitStateChip status={visit.status} overdue={isOverdue(visit.scheduled_at)} />
        <span className={`field-vrow__when${visit.scheduled_at ? '' : ' field-vrow__when--awaiting'}`}>
          {visit.scheduled_at
            ? `${formatDate(visit.scheduled_at, locale)} · ${formatTime(visit.scheduled_at, locale)}`
            : // The chip already says it awaits scheduling: here, the month it is due, when known
              visit.due_month
              ? interpolate(t.field.awaiting.dueMonth, { month: formatMonth(visit.due_month, locale) })
              : t.field.state.unscheduled}
        </span>
      </span>
      <span className="field-vrow__customer">{visit.customer?.name ?? t.field.visit.noValue}</span>
      {visit.reference ? (
        <span className="field-vrow__device">
          <span className="field-visually-hidden">{t.serviceRequests.reference}: </span>
          <bdi dir="ltr" className="field-request-ref">{visit.reference}</bdi>
          {' · '}
          {visit.type_label}
        </span>
      ) : null}
      <span className="field-vrow__device">
        <bdi>{visit.device?.name ?? t.field.visit.noValue}</bdi>
        {' · '}
        <SerialNumber value={visit.device?.serial_number} />
      </span>
      <span className="field-vrow__contract">
        <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
        {visit.contract ? (
          <>
            <span className="field-visually-hidden">{tv.contract}: </span>
            <bdi dir="ltr">{contractLabel(visit.contract)}</bdi>
          </>
        ) : (
          <span className="field-vrow__muted">{tv.noContract}</span>
        )}
      </span>
    </Link>
  );
});

/** A placeholder the height of a row, so nothing moves when the rows arrive. */
export function VisitListRowSkeleton() {
  return (
    <span className="field-vrow field-vrow--skeleton" aria-hidden="true">
      <span className="field-vrow__top">
        <span className="ui-skeleton field-skeleton-chip" />
        <span className="ui-skeleton field-skeleton-line" style={{ inlineSize: '40%' }} />
      </span>
      <span className="ui-skeleton field-skeleton-line" style={{ inlineSize: '60%' }} />
      <span className="ui-skeleton field-skeleton-line" style={{ inlineSize: '75%' }} />
      <span className="ui-skeleton field-skeleton-line" style={{ inlineSize: '35%' }} />
    </span>
  );
}

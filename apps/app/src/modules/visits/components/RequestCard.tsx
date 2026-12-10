import { FileStack } from 'lucide-react';
import { formatDate, formatNumber, interpolate, useLocale } from '@servexa/shared';
import type { Visit } from '../types';

/**
 * The visit's service request: its reference and, for a follow-up, what
 * the earlier visits in it found and did, so the engineer arriving for
 * visit 2 starts where visit 1 stopped.
 */
export function RequestCard({ visit }: { visit: Visit }) {
  const { locale, t } = useLocale();
  const ts = t.serviceRequests;
  const te = ts.earlier;
  const earlier = visit.earlier_visits ?? [];
  if (!visit.request) {
    return null;
  }

  return (
    <section className="field-card" aria-label={ts.reference}>
      <p className="field-fact">
        <FileStack size={18} strokeWidth={1.75} aria-hidden="true" />
        <span className="field-fact__body">
          <span className="field-fact__label">{ts.reference}</span>
          <span className="field-fact__value field-fact__value--strong">
            {visit.reference ? (
              <bdi dir="ltr" className="field-request-ref">{visit.reference}</bdi>
            ) : (
              ts.withoutReference
            )}
          </span>
          <span className="field-fact__value">
            {visit.request.type_label}
            {visit.visit_number != null
              ? ` · ${interpolate(ts.detail.visitNumber, { n: formatNumber(visit.visit_number, locale) })}`
              : ''}
          </span>
        </span>
      </p>

      {earlier.length > 0 ? (
        <>
          <h2 className="field-card__title">{te.title}</h2>
          <ol className="field-earlier">
            {earlier.map((previous) => {
              const when = previous.completed_at ?? previous.scheduled_at;
              const rows = [
                { label: te.findings, value: previous.findings },
                { label: te.actionsTaken, value: previous.actions_taken },
                { label: te.partsUsed, value: previous.parts_used },
              ].filter((row) => row.value && row.value.trim() !== '');
              return (
                <li key={previous.id} className="field-earlier__item">
                  <span className="field-earlier__head">
                    <strong>{interpolate(ts.detail.visitNumber, { n: formatNumber(previous.visit_number, locale) })}</strong>
                    <span>{previous.status_label}</span>
                    {when ? <span>{formatDate(when, locale)}</span> : null}
                    {previous.engineer_name ? <span>{previous.engineer_name}</span> : null}
                  </span>
                  {rows.length > 0 ? (
                    rows.map((row) => (
                      <span key={row.label}>
                        <span className="field-earlier__label">{row.label}</span>
                        <p className="field-earlier__text">{row.value}</p>
                      </span>
                    ))
                  ) : (
                    <p className="field-earlier__text">{te.notRecorded}</p>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      ) : null}
    </section>
  );
}

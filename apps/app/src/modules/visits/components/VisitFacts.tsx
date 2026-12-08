import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ClipboardList, Cpu, FileText, MapPin, Phone, User } from 'lucide-react';
import { formatDate, interpolate, useLocale, SerialNumber, contractLabel } from '@servexa/shared';
import { useLastVisit } from '../hooks/useVisitData';
import { RequestCard } from './RequestCard';
import { addressParts, mapsHref, telHref } from '../lib/day';
import type { Visit } from '../types';

/**
 * Who, where and what, before arrival: the customer's address and phone,
 * the device, what the contract covers (with its notes, which carry real
 * instructions) and what was found on the device last time.
 */
export function VisitFacts({ visit }: { visit: Visit }) {
  const { dir, t } = useLocale();
  const tv = t.field.visit;
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const customer = visit.customer;
  const address = addressParts(customer).join(t.field.listSeparator);
  const tel = telHref(customer?.phone);
  const maps = mapsHref(customer);

  return (
    <>
      <section className="field-card" aria-label={tv.customer}>
        <p className="field-fact">
          <User size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="field-fact__body">
            <span className="field-fact__label">{tv.customer}</span>
            <span className="field-fact__value field-fact__value--strong">{customer?.name ?? tv.noValue}</span>
          </span>
        </p>
        {address ? (
          <p className="field-fact">
            <MapPin size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="field-fact__body">
              <span className="field-fact__label">{tv.address}</span>
              {maps ? (
                <a href={maps} target="_blank" rel="noopener noreferrer" className="field-fact__value field-link">
                  {address}
                </a>
              ) : (
                <span className="field-fact__value">{address}</span>
              )}
            </span>
          </p>
        ) : null}
        {customer?.phone ? (
          <p className="field-fact">
            <Phone size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="field-fact__body">
              <span className="field-fact__label">{tv.phone}</span>
              {tel ? (
                <a href={tel} className="field-fact__value field-link field-ltr">{customer.phone}</a>
              ) : (
                <span className="field-fact__value field-ltr">{customer.phone}</span>
              )}
            </span>
          </p>
        ) : null}
      </section>

      <RequestCard visit={visit} />

      <section className="field-card" aria-label={tv.device}>
        <Link to={`/devices/${visit.device_id}`} className="field-fact field-fact--link">
          <Cpu size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="field-fact__body">
            <span className="field-fact__label">{tv.device}</span>
            <span className="field-fact__value field-fact__value--strong">{visit.device?.name ?? tv.noValue}</span>
            {visit.device ? <SerialNumber value={visit.device.serial_number} className="field-fact__value" /> : null}
          </span>
          <Chevron size={18} strokeWidth={1.75} aria-label={tv.viewDevice} />
        </Link>

        {visit.contract ? (
          <>
            <div className="field-fact">
              <FileText size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="field-fact__body">
                <span className="field-fact__label">{tv.contract}</span>
                <span className="field-fact__value">
                  <bdi dir="ltr">{contractLabel(visit.contract)}</bdi>
                  {' · '}
                  {visit.contract.coverage_type_label}
                </span>
              </span>
            </div>
            {visit.contract.coverage_notes ? (
              <div className="field-notes">
                <span className="field-fact__label">{tv.coverageNotes}</span>
                <p className="field-notes__text" dir="auto">{visit.contract.coverage_notes}</p>
              </div>
            ) : null}
          </>
        ) : (
          <p className="field-muted">{tv.noContract}</p>
        )}
      </section>

      <LastVisitCard deviceId={visit.device_id} currentVisitId={visit.id} />
    </>
  );
}

function LastVisitCard({ deviceId, currentVisitId }: { deviceId: number; currentVisitId: number }) {
  const { locale, t } = useLocale();
  const tv = t.field.visit;
  const tf = t.visits.fields;
  const { data, loading } = useLastVisit(deviceId);

  if (loading && data === null) {
    return null;
  }

  // The visit itself, once completed, is not "the last one before it"
  const last = data && data.id !== currentVisitId ? data : null;

  return (
    <section className="field-card" aria-label={tv.lastVisit}>
      <h2 className="field-card__title">
        <ClipboardList size={18} strokeWidth={1.75} aria-hidden="true" />
        {tv.lastVisit}
      </h2>
      {last ? (
        <>
          <p className="field-muted">
            {interpolate(tv.lastVisitMeta, {
              date: formatDate(last.completed_at, locale),
              engineer: last.engineer_name ?? tv.noValue,
            })}
            {' · '}
            {last.type_label}
          </p>
          <ReportValue label={tf.findings} value={last.findings} />
          <ReportValue label={tf.actionsTaken} value={last.actions_taken} />
          <ReportValue label={tf.partsUsed} value={last.parts_used} />
        </>
      ) : (
        <p className="field-muted">{tv.lastVisitNone}</p>
      )}
    </section>
  );
}

export function ReportValue({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value || !value.trim()) {
    return null;
  }
  return (
    <div className="field-report-value">
      <span className="field-fact__label">{label}</span>
      <p className="field-report-value__text" dir="auto">{value}</p>
    </div>
  );
}

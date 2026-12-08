import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Cpu,
  FileText,
  MapPin,
  PenLine,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {
  Button,
  Card,
  EngineerBadge,
  PageHeader,
  SerialNumber,
  Spinner,
  StatusBadge,
  apiError,
  buttonClassName,
  contractLabel,
  formatDate,
  formatDateTime,
  formatNumber,
  interpolate,
  useLocale,
  useRole,
  type ParsedApiError,
  type ReferenceWarning,
} from '@servexa/shared';
import {
  closeServiceRequest,
  reopenServiceRequest,
  setServiceRequestReference,
} from '../api/visits.api';
import { FormErrorAlert } from '../components/FormErrorAlert';
import { ReferenceField } from '../components/ReferenceField';
import { useServiceRequest } from '../hooks/useServiceRequests';
import { fieldErrorFrom } from '../utils';
import '../visits.css';

function MetaItem({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="portal-detail-meta-item">
      <span className="portal-detail-meta-item__label">
        {icon}
        <span>{label}</span>
      </span>
      <span className="portal-detail-meta-item__value">{children}</span>
    </div>
  );
}

/** One service request: what it is for, and its visits in order with what each found. */
export function ServiceRequestDetail() {
  const { id } = useParams<{ id: string }>();
  const { locale, dir, t } = useLocale();
  const ts = t.serviceRequests;
  const td = ts.detail;
  const { can } = useRole();
  const canManage = can('manage_visits') || can('schedule_visits');
  const { request, setRequest, loading, error, refresh } = useServiceRequest(Number(id));

  const [busy, setBusy] = useState<boolean>(false);
  const [actionError, setActionError] = useState<ParsedApiError | null>(null);
  const [editingReference, setEditingReference] = useState<boolean>(false);
  const [reference, setReference] = useState<string>('');
  const [warnings, setWarnings] = useState<ReferenceWarning[]>([]);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const back = (
    <Link to="/visits/requests" className="portal-back-link">
      <BackIcon size={16} strokeWidth={1.75} />
      <span>{td.back}</span>
    </Link>
  );

  if (loading) {
    return (
      <div className="portal-detail-loading">
        <Spinner size="md" />
      </div>
    );
  }

  if (error || !request) {
    return (
      <Card className="portal-module-empty" role="alert">
        <span className="portal-module-empty__icon portal-module-empty__icon--danger">
          <AlertTriangle size={24} strokeWidth={1.75} />
        </span>
        <p className="portal-module-empty__title">{error || t.portal.visits.detailLoadFailed}</p>
        <div className="portal-detail-error-actions">
          <Link to="/visits/requests" className={buttonClassName({ variant: 'secondary' })}>
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{td.back}</span>
          </Link>
          <Button
            type="button"
            variant="secondary"
            icon={<RefreshCw size={16} strokeWidth={1.75} />}
            onClick={refresh}
          >
            {t.dashboard.retry}
          </Button>
        </div>
      </Card>
    );
  }

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setActionError(null);
    try {
      await task();
    } catch (err: unknown) {
      setActionError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleClosed = () =>
    run(async () => {
      setRequest(
        request.status === 'open'
          ? await closeServiceRequest(request.id)
          : await reopenServiceRequest(request.id),
      );
    });

  const saveReference = () =>
    run(async () => {
      const result = await setServiceRequestReference(request.id, reference.trim());
      setWarnings(result.warnings);
      setEditingReference(false);
      refresh();
    });

  const visits = request.visits ?? [];

  return (
    <div className="portal-visits-screen">
      <PageHeader
        backAction={back}
        title={
          request.reference ? (
            <bdi dir="ltr" className="portal-visit-ref">{request.reference}</bdi>
          ) : (
            ts.withoutReference
          )
        }
        meta={
          <>
            <StatusBadge
              status={request.status === 'open' ? 'in_progress' : 'completed'}
              label={request.status_label}
            />
            <span className="portal-visit-type-chip">{request.type_label}</span>
          </>
        }
        actions={
          canManage ? (
            <>
              {request.reference === null && !editingReference ? (
                <Button
                  type="button"
                  variant="secondary"
                  icon={<PenLine size={16} strokeWidth={1.75} />}
                  onClick={() => {
                    setActionError(null);
                    setEditingReference(true);
                  }}
                >
                  {td.setReference}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                loading={busy}
                icon={
                  request.status === 'open' ? (
                    <CheckCircle2 size={16} strokeWidth={1.75} />
                  ) : (
                    <RotateCcw size={16} strokeWidth={1.75} />
                  )
                }
                onClick={toggleClosed}
              >
                {request.status === 'open' ? td.close : td.reopen}
              </Button>
            </>
          ) : null
        }
      />

      {actionError && !editingReference ? (
        <FormErrorAlert apiError={actionError} knownFields={new Set()} />
      ) : null}

      {warnings.map((warning) => (
        <p key={warning.code} className="portal-reference-field__warning" role="status">
          <AlertTriangle size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>{warning.message}</span>
        </p>
      ))}

      {editingReference ? (
        <Card>
          <form
            className="portal-request-reference-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void saveReference();
            }}
          >
            <FormErrorAlert apiError={actionError} knownFields={new Set(['reference'])} />
            <ReferenceField
              value={reference}
              onChange={setReference}
              deviceId={request.device?.id ?? null}
              disabled={busy}
              error={fieldErrorFrom(actionError, 'reference')}
            />
            <div className="portal-request-reference-form__actions">
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setEditingReference(false)}>
                {td.cancel}
              </Button>
              <Button type="submit" variant="primary" loading={busy}>
                {td.saveReference}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card>
        <div className="portal-detail-meta-grid">
          <MetaItem icon={<Building2 size={15} strokeWidth={1.75} aria-hidden="true" />} label={td.customer}>
            {request.customer ? (
              <Link to={`/customers/${request.customer.id}`} className="portal-entity-cell__link">
                {request.customer.name}
              </Link>
            ) : (
              t.portal.common.notSpecified
            )}
          </MetaItem>
          <MetaItem icon={<Cpu size={15} strokeWidth={1.75} aria-hidden="true" />} label={td.device}>
            {request.device ? (
              <span className="portal-entity-cell">
                <Link to={`/devices/${request.device.id}`} className="portal-entity-cell__link">
                  {request.device.name}
                </Link>
                <SerialNumber value={request.device.serial_number} className="portal-entity-cell__code" />
              </span>
            ) : (
              t.portal.common.notSpecified
            )}
          </MetaItem>
          <MetaItem icon={<FileText size={15} strokeWidth={1.75} aria-hidden="true" />} label={td.contract}>
            {request.contract ? (
              <Link to={`/contracts/${request.contract.id}`} className="portal-entity-cell__link portal-cell-ltr">
                {contractLabel(request.contract)}
              </Link>
            ) : (
              <span className="portal-muted-text">{t.portal.common.notSpecified}</span>
            )}
          </MetaItem>
          <MetaItem icon={<MapPin size={15} strokeWidth={1.75} aria-hidden="true" />} label={td.area}>
            {request.area_code ? `${ts.areas[request.area_code]} (${request.area_code})` : t.portal.common.notSpecified}
          </MetaItem>
          <MetaItem icon={<CalendarClock size={15} strokeWidth={1.75} aria-hidden="true" />} label={td.openedOn}>
            {formatDate(request.opened_on, locale)}
          </MetaItem>
          {request.closed_at ? (
            <MetaItem icon={<CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />} label={td.closedAt}>
              {formatDateTime(request.closed_at, locale)}
            </MetaItem>
          ) : null}
        </div>
        {request.imported_visit_number !== null ? (
          <p className="portal-notes-block">
            {interpolate(ts.historical, { n: formatNumber(request.imported_visit_number, locale) })}
          </p>
        ) : null}
      </Card>

      <Card>
        <div className="portal-section-header">
          <div className="portal-section-header__title-group">
            <h2 className="portal-section-header__title">{td.visits}</h2>
            <span className="portal-count-badge">{formatNumber(visits.length, locale)}</span>
          </div>
        </div>
        {visits.length === 0 ? (
          <p className="portal-tab-empty">{td.noVisits}</p>
        ) : (
          <ol className="portal-request-visits">
            {visits.map((visit) => {
              const report = [
                { label: td.findings, value: visit.findings },
                { label: td.actionsTaken, value: visit.actions_taken },
                { label: td.partsUsed, value: visit.parts_used },
              ].filter((row) => row.value && row.value.trim() !== '');
              const when = visit.completed_at ?? visit.scheduled_at;
              return (
                <li key={visit.id} className="portal-request-visit">
                  <div className="portal-request-visit__head">
                    <Link to={`/visits/${visit.id}`} className="portal-entity-cell__link portal-request-visit__title">
                      {interpolate(td.visitNumber, { n: formatNumber(visit.visit_number, locale) })}
                    </Link>
                    {visit.reference ? (
                      <bdi dir="ltr" className="portal-visit-ref portal-muted-text">{visit.reference}</bdi>
                    ) : null}
                    <StatusBadge status={visit.status} label={visit.status_label} />
                    {when ? <span className="portal-muted-text">{formatDateTime(when, locale)}</span> : null}
                    {visit.engineer_name ? (
                      <EngineerBadge engineerId={visit.engineer_id} name={visit.engineer_name} size="sm" showName />
                    ) : null}
                  </div>
                  {report.length > 0 ? (
                    <dl className="portal-visit-report">
                      {report.map((row) => (
                        <div key={row.label} className="portal-visit-report__row">
                          <dt>{row.label}</dt>
                          <dd>{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </Card>
    </div>
  );
}

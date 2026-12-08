import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Cpu,
  Edit3,
  FileText,
  MapPin,
  RefreshCw,
  SkipForward,
  Trash2,
  UserCog,
} from 'lucide-react';
import {
  buttonClassName,
  Button,
  Card,
  ConfirmDialog,
  EngineerBadge,
  PageHeader,
  Spinner,
  StatusBadge,
  formatDateTime,
  formatNumber,
  interpolate,
  useLocale,
  useRole,
  type ParsedApiError,
  apiError as parseApiError,
  SerialNumber,
  contractLabel,
} from '@servexa/shared';
import { useCustomersDropdown } from '../../customers';
import { deleteVisitAttachment } from '../api/visits.api';
import { AttachmentGallery } from '../components/AttachmentGallery';
import { ReassignModal } from '../components/ReassignModal';
import { VisitFormModal } from '../components/VisitFormModal';
import { useEngineers } from '../hooks/useEngineers';
import { useVisit } from '../hooks/useVisit';
import { useVisitMutations } from '../hooks/useVisitMutations';
import type { VisitAttachment, VisitPayload } from '../types';
import { canSkipVisit, formatDuration, isVisitOpen } from '../utils';
import '../visits.css';
import { Coverage } from '../../../ui/Coverage';

export function VisitDetail() {
  const { id } = useParams<{ id: string }>();
  const visitId = Number(id);
  const navigate = useNavigate();
  const { locale, dir, t } = useLocale();
  const tv = t.portal.visits;
  const td = tv.detail;
  const { can } = useRole();
  const canSchedule = can('schedule_visits') || can('manage_visits');
  const canDelete = can('manage_visits');

  const { visit, attachments, loading, error, refresh } = useVisit(visitId);
  const { customers } = useCustomersDropdown();
  const { engineers } = useEngineers();
  const {
    saving,
    acting,
    mutationError,
    clearMutationError,
    update,
    skip,
    remove,
  } = useVisitMutations();

  const [editOpen, setEditOpen] = useState<boolean>(false);
  const [reassignOpen, setReassignOpen] = useState<boolean>(false);
  const [skipOpen, setSkipOpen] = useState<boolean>(false);
  const [deleteOpen, setDeleteOpen] = useState<boolean>(false);
  const [deletingAttachment, setDeletingAttachment] =
    useState<VisitAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState<ParsedApiError | null>(null);
  const [attachmentBusy, setAttachmentBusy] = useState<boolean>(false);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (loading && !visit) {
    return (
      <div className="portal-detail-loading">
        <Spinner size="md" />
      </div>
    );
  }

  if (error || !visit) {
    return (
      <Card className="portal-module-empty" role="alert">
        <span className="portal-module-empty__icon portal-module-empty__icon--danger">
          <AlertTriangle size={24} strokeWidth={1.75} />
        </span>
        <p className="portal-module-empty__title">
          {error || tv.detailLoadFailed}
        </p>
        <div className="portal-detail-error-actions">
          <Link to="/visits" className={buttonClassName({ variant: 'secondary' })}>
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{tv.backToVisits}</span>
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

  const visitName = visit.title || visit.device?.name || `#${visit.id}`;
  const open = isVisitOpen(visit.status);
  const duration = formatDuration(visit.duration_minutes, tv, locale);

  const handleUpdate = async (payload: Partial<VisitPayload>) => {
    try {
      await update(visit.id, payload);
      setEditOpen(false);
      setReassignOpen(false);
      refresh();
    } catch {
      // 422 errors stay on the modal
    }
  };

  const handleSkip = async () => {
    try {
      await skip(visit.id);
      setSkipOpen(false);
      refresh();
    } catch {
      // error surfaces in ConfirmDialog
    }
  };

  const handleDelete = async () => {
    try {
      await remove(visit.id);
      navigate('/visits', { replace: true });
    } catch {
      // error surfaces in ConfirmDialog
    }
  };

  const handleDeleteAttachment = async () => {
    if (!deletingAttachment) {
      return;
    }
    setAttachmentBusy(true);
    setAttachmentError(null);
    try {
      await deleteVisitAttachment(visit.id, deletingAttachment.id);
      setDeletingAttachment(null);
      refresh();
    } catch (err: unknown) {
      setAttachmentError(parseApiError(err));
    } finally {
      setAttachmentBusy(false);
    }
  };

  const timeline: Array<{
    key: string;
    label: string;
    value: string | null;
    icon: ReactNode;
  }> = [
    {
      key: 'scheduled',
      label: td.scheduled,
      value: visit.scheduled_at ? formatDateTime(visit.scheduled_at, locale) : t.visits.statuses.unscheduled,
      icon: <CalendarClock size={16} strokeWidth={1.75} />,
    },
    {
      key: 'arrived',
      label: td.arrived,
      value: visit.arrived_at ? formatDateTime(visit.arrived_at, locale) : null,
      icon: <MapPin size={16} strokeWidth={1.75} />,
    },
    {
      key: 'completed',
      label: td.completed,
      value: visit.completed_at ? formatDateTime(visit.completed_at, locale) : null,
      icon: <CheckCircle2 size={16} strokeWidth={1.75} />,
    },
  ];

  const report: Array<{ label: string; value: string | null }> = [
    { label: td.findings, value: visit.findings },
    { label: td.actionsTaken, value: visit.actions_taken },
    { label: td.partsUsed, value: visit.parts_used },
    { label: td.signature, value: visit.customer_signature },
  ];
  const hasReport = report.some((r) => r.value && r.value.trim() !== '');

  return (
    <div className="portal-visits-screen">
      <PageHeader
        backAction={
          <Link to="/visits" className="portal-back-link">
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{tv.backToVisits}</span>
          </Link>
        }
        title={visitName}
        meta={
          <>
            <StatusBadge status={visit.status} label={visit.status_label} />
            <span className="portal-visit-type-chip">{visit.type_label}</span>
            <Link
              to={`/visits/requests/${visit.request_id}`}
              className="portal-entity-cell__link"
              title={t.serviceRequests.reference}
            >
              <bdi dir="ltr" className="portal-visit-ref">
                {visit.reference ?? t.serviceRequests.noReference}
              </bdi>
            </Link>
          </>
        }
        actions={
          <>
            {canSchedule && open ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  icon={<Edit3 size={16} strokeWidth={1.75} />}
                  onClick={() => {
                    clearMutationError();
                    setEditOpen(true);
                  }}
                >
                  {tv.actions.edit}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  icon={<UserCog size={16} strokeWidth={1.75} />}
                  onClick={() => {
                    clearMutationError();
                    setReassignOpen(true);
                  }}
                >
                  {tv.actions.reassign}
                </Button>
              </>
            ) : null}
            {canSchedule && canSkipVisit(visit.status) ? (
              <Button
                type="button"
                variant="secondary"
                icon={<SkipForward size={16} strokeWidth={1.75} />}
                onClick={() => {
                  clearMutationError();
                  setSkipOpen(true);
                }}
              >
                {tv.actions.skip}
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="secondary"
                icon={<Trash2 size={16} strokeWidth={1.75} />}
                onClick={() => {
                  clearMutationError();
                  setDeleteOpen(true);
                }}
              >
                {tv.actions.delete}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="portal-visit-detail-grid">
        <Card>
          <h2 className="portal-section-title">{td.siteTitle}</h2>
          <div className="portal-detail-meta-grid">
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                <Building2 size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{tv.fields.customer}</span>
              </span>
              <span className="portal-detail-meta-item__value">
                {visit.customer ? (
                  <Link
                    to={`/customers/${visit.customer.id}`}
                    className="portal-entity-cell__link"
                  >
                    {visit.customer.name}
                  </Link>
                ) : (
                  t.portal.common.notSpecified
                )}
              </span>
            </div>
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                <Cpu size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{tv.fields.device}</span>
              </span>
              <span className="portal-detail-meta-item__value">
                {visit.device ? (
                  <span className="portal-entity-cell">
                    <Link
                      to={`/devices/${visit.device.id}`}
                      className="portal-entity-cell__link"
                    >
                      {visit.device.name}
                    </Link>
                    <SerialNumber value={visit.device.serial_number} className="portal-entity-cell__code" />
                  </span>
                ) : (
                  t.portal.common.notSpecified
                )}
              </span>
            </div>
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{td.contract}</span>
              </span>
              <span className="portal-detail-meta-item__value">
                {visit.contract ? (
                  <span className="portal-entity-cell">
                    <Link
                      to={`/contracts/${visit.contract.id}`}
                      className="portal-entity-cell__link portal-cell-ltr"
                    >
                      {contractLabel(visit.contract)}
                    </Link>
                    <span className="portal-entity-cell__code">
                      <Coverage coverage={visit.contract} />
                    </span>
                  </span>
                ) : (
                  <span className="portal-muted-text">{td.noContract}</span>
                )}
              </span>
            </div>
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                <span>{tv.fields.engineer}</span>
              </span>
              <span className="portal-detail-meta-item__value">
                {visit.engineer_name ? (
                  <EngineerBadge
                    engineerId={visit.engineer_id}
                    name={visit.engineer_name}
                    size="sm"
                    showName
                  />
                ) : (
                  t.portal.common.notSpecified
                )}
              </span>
            </div>
          </div>
          {visit.notes ? <p className="portal-notes-block">{visit.notes}</p> : null}
        </Card>

        <Card>
          <h2 className="portal-section-title">{td.timelineTitle}</h2>
          <ol className="portal-visit-timeline">
            {timeline.map((step) => (
              <li
                key={step.key}
                className={`portal-visit-timeline__step ${step.value ? 'portal-visit-timeline__step--done' : ''}`.trim()}
              >
                <span className="portal-visit-timeline__marker" aria-hidden="true">
                  {step.icon}
                </span>
                <span className="portal-visit-timeline__text">
                  <span className="portal-visit-timeline__label">{step.label}</span>
                  <span className="portal-visit-timeline__value">
                    {step.value ?? td.notYet}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {duration ? (
            <div className="portal-visit-duration">
              <span>{td.duration}</span>
              <strong>{duration}</strong>
            </div>
          ) : null}
        </Card>
      </div>

      <Card>
        <h2 className="portal-section-title">{td.reportTitle}</h2>
        {hasReport ? (
          <dl className="portal-visit-report">
            {report.map((row) => (
              <div key={row.label} className="portal-visit-report__row">
                <dt>{row.label}</dt>
                <dd>{row.value?.trim() ? row.value : t.portal.common.notSpecified}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="portal-tab-empty">{td.noReport}</p>
        )}
      </Card>

      <Card>
        <div className="portal-section-header">
          <div className="portal-section-header__title-group">
            <h2 className="portal-section-header__title">{td.attachmentsTitle}</h2>
            <span className="portal-count-badge">
              {formatNumber(attachments.length, locale)}
            </span>
          </div>
        </div>
        {attachments.length > 0 ? (
          <AttachmentGallery
            visitId={visit.id}
            attachments={attachments}
            onDelete={(attachment) => {
              setAttachmentError(null);
              setDeletingAttachment(attachment);
            }}
          />
        ) : (
          <p className="portal-tab-empty">{td.noAttachments}</p>
        )}
      </Card>

      <VisitFormModal
        key={editOpen ? `edit-${visit.id}` : 'closed'}
        open={editOpen}
        initialVisit={visit}
        customers={customers}
        engineers={engineers}
        saving={saving}
        apiError={editOpen ? mutationError : null}
        onSubmit={handleUpdate}
        onClose={() => {
          setEditOpen(false);
          clearMutationError();
        }}
      />

      <ReassignModal
        key={reassignOpen ? `reassign-${visit.id}` : 'closed'}
        visit={reassignOpen ? visit : null}
        engineers={engineers}
        saving={saving}
        apiError={reassignOpen ? mutationError : null}
        onSubmit={handleUpdate}
        onClose={() => {
          setReassignOpen(false);
          clearMutationError();
        }}
      />

      <ConfirmDialog
        tone="danger"
        open={skipOpen}
        title={tv.actions.confirmSkipTitle}
        message={interpolate(tv.actions.confirmSkipMessage, { title: visitName })}
        confirmLabel={tv.actions.confirmSkipBtn}
        loading={acting}
        apiError={skipOpen ? mutationError : null}
        onConfirm={handleSkip}
        onClose={() => {
          setSkipOpen(false);
          clearMutationError();
        }}
      />

      <ConfirmDialog
        tone="danger"
        open={deleteOpen}
        title={tv.actions.confirmDeleteTitle}
        message={interpolate(tv.actions.confirmDeleteMessage, { title: visitName })}
        confirmLabel={tv.actions.confirmDeleteBtn}
        loading={acting}
        apiError={deleteOpen ? mutationError : null}
        onConfirm={handleDelete}
        onClose={() => {
          setDeleteOpen(false);
          clearMutationError();
        }}
      />

      <ConfirmDialog
        tone="danger"
        open={Boolean(deletingAttachment)}
        title={td.confirmDeleteAttachmentTitle}
        message={
          deletingAttachment
            ? interpolate(td.confirmDeleteAttachmentMessage, {
                name: deletingAttachment.original_name,
              })
            : ''
        }
        confirmLabel={td.confirmDeleteAttachmentBtn}
        loading={attachmentBusy}
        apiError={attachmentError}
        onConfirm={handleDeleteAttachment}
        onClose={() => {
          setDeletingAttachment(null);
          setAttachmentError(null);
        }}
      />
    </div>
  );
}

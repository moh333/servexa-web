import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Edit3,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  buttonClassName,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  DaysRemaining,
  PageHeader,
  Spinner,
  StatusBadge,
  formatDate,
  interpolate,
  useLocale,
  type DataTableColumn,
  useRole,
  SerialNumber,
  contractLabel,
} from '@servexa/shared';
import { useCustomersDropdown } from '../../customers';
import { DeviceFormModal } from '../components/DeviceFormModal';
import { useDevice } from '../hooks/useDevice';
import { useDeviceMutations } from '../hooks/useDeviceMutations';
import type {
  DeviceContractHistoryItem,
  DevicePayload,
  DeviceVisit,
} from '../types';
import '../devices.css';
import { Coverage } from '../../../ui/Coverage';

export function DeviceDetail() {
  const { id } = useParams<{ id: string }>();
  const deviceId = Number(id);
  const navigate = useNavigate();
  const { locale, dir, t } = useLocale();
  const { can } = useRole();

  const { device, history, visits, loading, error, refresh } =
    useDevice(deviceId);
  const { customers } = useCustomersDropdown();
  const {
    saving,
    acting,
    mutationError,
    clearMutationError,
    update,
    remove,
  } = useDeviceMutations();

  const [editOpen, setEditOpen] = useState<boolean>(false);
  const [deleteOpen, setDeleteOpen] = useState<boolean>(false);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (loading && !device) {
    return (
      <div className="portal-detail-loading">
        <Spinner size="md" />
      </div>
    );
  }

  if (error || !device) {
    return (
      <Card className="portal-module-empty" role="alert">
        <span className="portal-module-empty__icon portal-module-empty__icon--danger">
          <AlertTriangle size={24} strokeWidth={1.75} />
        </span>
        <p className="portal-module-empty__title">
          {error || t.portal.devices.detailLoadFailed}
        </p>
        <div className="portal-detail-error-actions">
          <Link to="/devices" className={buttonClassName({ variant: 'secondary' })}>
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{t.portal.devices.backToDevices}</span>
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

  const handleUpdate = async (payload: DevicePayload) => {
    try {
      await update(device.id, payload);
      setEditOpen(false);
      refresh();
    } catch {
      // 422 errors displayed inside DeviceFormModal
    }
  };

  const handleDelete = async () => {
    try {
      await remove(device.id);
      navigate('/devices', { replace: true });
    } catch {
      // error surfaces in ConfirmDialog
    }
  };

  const historyColumns: readonly DataTableColumn<DeviceContractHistoryItem>[] =
    [
      {
        key: 'reference',
        header: t.portal.contracts.columns.reference,
        sortable: false,
        render: (row) => (
          <Link
            to={`/contracts/${row.id}`}
            className="portal-entity-cell__link portal-cell-ltr"
          >
            {contractLabel(row)}
          </Link>
        ),
      },
      {
        key: 'coverage_type',
        header: t.portal.contracts.columns.coverageType,
        sortable: false,
        render: (row) => <Coverage coverage={row} />,
      },
      {
        key: 'starts_at',
        header: t.portal.contracts.columns.startsAt,
        sortable: false,
        render: (row) => <span>{formatDate(row.starts_at, locale)}</span>,
      },
      {
        key: 'ends_at',
        header: t.portal.contracts.columns.endsAt,
        sortable: false,
        render: (row) => <span>{formatDate(row.ends_at, locale)}</span>,
      },
      {
        key: 'attached_at',
        header: t.portal.devices.detail.attachedAtColumn,
        sortable: false,
        render: (row) => <span>{formatDate(row.attached_at, locale)}</span>,
      },
      {
        key: 'status',
        header: t.portal.contracts.columns.status,
        sortable: false,
        render: (row) => (
          <StatusBadge status={row.status} label={row.status_label} />
        ),
      },
    ];

  const visitColumns: readonly DataTableColumn<DeviceVisit>[] = [
    {
      key: 'title',
      header: t.portal.devices.detail.visitColumns.title,
      sortable: false,
      render: (row) => (
        <span className="portal-entity-cell__name">{row.title}</span>
      ),
    },
    {
      key: 'type',
      header: t.portal.devices.detail.visitColumns.type,
      sortable: false,
      render: (row) => <span>{row.type_label}</span>,
    },
    {
      key: 'engineer',
      header: t.portal.devices.detail.visitColumns.engineer,
      sortable: false,
      render: (row) => (
        <span>{row.engineer_name || t.portal.common.notSpecified}</span>
      ),
    },
    {
      key: 'scheduled_at',
      header: t.portal.devices.detail.visitColumns.scheduledAt,
      sortable: false,
      render: (row) => <span>{formatDate(row.scheduled_at, locale)}</span>,
    },
    {
      key: 'completed_at',
      header: t.portal.devices.detail.visitColumns.completedAt,
      sortable: false,
      render: (row) => (
        <span>
          {row.completed_at
            ? formatDate(row.completed_at, locale)
            : t.portal.common.notSpecified}
        </span>
      ),
    },
    {
      key: 'status',
      header: t.portal.devices.detail.visitColumns.status,
      sortable: false,
      render: (row) => (
        <StatusBadge status={row.status} label={row.status_label} />
      ),
    },
  ];

  const fields: Array<{ label: string; value: ReactNode; ltr?: boolean }> = [
    {
      label: t.portal.devices.fields.serialNumber,
      value: <SerialNumber value={device.serial_number} />,
    },
    {
      label: t.portal.devices.fields.model,
      value: device.model || t.portal.common.notSpecified,
      ltr: true,
    },
    {
      label: t.portal.devices.fields.manufacturer,
      value: device.manufacturer || t.portal.common.notSpecified,
    },
    { label: t.portal.devices.fields.category, value: device.category_label },
    {
      label: t.portal.devices.fields.installedAt,
      value: device.installed_at
        ? formatDate(device.installed_at, locale)
        : t.portal.common.notSpecified,
    },
  ];

  return (
    <div className="portal-devices-screen">
      <PageHeader
        backAction={
          <Link to="/devices" className="portal-back-link">
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{t.portal.devices.backToDevices}</span>
          </Link>
        }
        title={device.name}
        meta={<StatusBadge status={device.status} label={device.status_label} />}
        subtitle={
          device.customer ? (
            <Link
              to={`/customers/${device.customer.id}`}
              className="portal-entity-cell__link"
            >
              {device.customer.name}
            </Link>
          ) : null
        }
        actions={
          <>
            {can('manage_devices') ? (
              <Button
                type="button"
                variant="secondary"
                icon={<Edit3 size={16} strokeWidth={1.75} />}
                onClick={() => {
                  clearMutationError();
                  setEditOpen(true);
                }}
              >
                {t.portal.devices.actions.edit}
              </Button>
            ) : null}
            {can('delete_devices') ? (
              <Button
                type="button"
                variant="secondary"
                icon={<Trash2 size={16} strokeWidth={1.75} />}
                onClick={() => {
                  clearMutationError();
                  setDeleteOpen(true);
                }}
              >
                {t.portal.devices.actions.delete}
              </Button>
            ) : null}
          </>
        }
      />

      <Card>
        <h2 className="portal-section-title">
          {t.portal.devices.detail.specsTitle}
        </h2>
        <div className="portal-detail-meta-grid">
          {fields.map((f) => (
            <div key={f.label} className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">{f.label}</span>
              <span
                className={`portal-detail-meta-item__value ${f.ltr ? 'portal-cell-ltr' : ''}`.trim()}
              >
                {f.value}
              </span>
            </div>
          ))}
        </div>
        {device.notes ? (
          <p className="portal-notes-block">{device.notes}</p>
        ) : null}
      </Card>

      <Card>
        <h2 className="portal-section-title">
          {t.portal.devices.detail.activeContractTitle}
        </h2>
        {device.active_contract ? (
          <div className="portal-detail-meta-grid">
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                {t.portal.contracts.columns.reference}
              </span>
              <Link
                to={`/contracts/${device.active_contract.id}`}
                className="portal-entity-cell__link portal-cell-ltr"
              >
                {contractLabel(device.active_contract)}
              </Link>
            </div>
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                {t.portal.contracts.columns.coverageType}
              </span>
              <span className="portal-detail-meta-item__value">
                <Coverage coverage={device.active_contract} />
              </span>
            </div>
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                {t.portal.contracts.columns.endsAt}
              </span>
              <span className="portal-detail-meta-item__value">
                {formatDate(device.active_contract.ends_at, locale)}
              </span>
            </div>
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                {t.portal.contracts.columns.daysRemaining}
              </span>
              <DaysRemaining days={device.warranty_days_remaining} />
            </div>
          </div>
        ) : (
          <p className="portal-tab-empty">
            {t.portal.devices.detail.noActiveContractDesc}
          </p>
        )}
      </Card>

      <section className="portal-detail-section">
        <h2 className="portal-section-title">
          {t.portal.devices.detail.contractHistoryTitle}
        </h2>
        <DataTable
          columns={historyColumns}
          rows={history}
          emptyState={
            <p className="portal-tab-empty">
              {t.portal.devices.detail.emptyContractHistory}
            </p>
          }
        />
      </section>

      <section className="portal-detail-section">
        <h2 className="portal-section-title">
          {t.portal.devices.detail.visitHistoryTitle}
        </h2>
        <DataTable
          columns={visitColumns}
          rows={visits}
          emptyState={
            <p className="portal-tab-empty">
              {t.portal.devices.detail.emptyVisitHistory}
            </p>
          }
        />
      </section>

      <DeviceFormModal
        key={editOpen ? `edit-${device.id}` : 'closed'}
        open={editOpen}
        initialDevice={device}
        customers={customers}
        saving={saving}
        apiError={editOpen ? mutationError : null}
        onSubmit={handleUpdate}
        onClose={() => {
          setEditOpen(false);
          clearMutationError();
        }}
      />

      <ConfirmDialog
        tone="danger"
        open={deleteOpen}
        title={t.portal.devices.actions.confirmDeleteTitle}
        message={interpolate(t.portal.devices.actions.confirmDeleteMessage, {
          name: device.name,
        })}
        confirmLabel={t.portal.devices.actions.confirmDeleteBtn}
        loading={acting}
        apiError={deleteOpen ? mutationError : null}
        onConfirm={handleDelete}
        onClose={() => {
          setDeleteOpen(false);
          clearMutationError();
        }}
      />
    </div>
  );
}

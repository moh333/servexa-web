import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Coins,
  Edit3,
  FileText,
  Hash,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Unlink,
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
  describeReference,
  formatDate,
  formatNumber,
  interpolate,
  useLocale,
  type DataTableColumn,
  useRole,
  SerialNumber,
} from '@servexa/shared';
import { useCustomersDropdown } from '../../customers';
import { ContractDevicePickerModal } from '../components/ContractDevicePickerModal';
import { ContractFormModal } from '../components/ContractFormModal';
import { useContract } from '../hooks/useContract';
import { useContractMutations } from '../hooks/useContractMutations';
import type { ContractCoveredDevice, ContractPayload } from '../types';
import '../contracts.css';

export function ContractDetail() {
  const { id } = useParams<{ id: string }>();
  const contractId = Number(id);
  const navigate = useNavigate();
  const { locale, dir, t } = useLocale();
  const { can } = useRole();
  const canManage = can('manage_contracts');

  const { contract, coveredDevices, loading, error, refresh } =
    useContract(contractId);
  const { customers: dropdownCustomers } = useCustomersDropdown();
  const {
    saving,
    acting,
    mutationError,
    clearMutationError,
    create,
    update,
    attachDevices,
    detachDevice,
  } = useContractMutations();

  const [formMode, setFormMode] = useState<'edit' | 'renew' | null>(null);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [detachingDevice, setDetachingDevice] =
    useState<ContractCoveredDevice | null>(null);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (loading && !contract) {
    return (
      <div className="portal-detail-loading">
        <Spinner size="md" />
      </div>
    );
  }

  if (error || !contract) {
    return (
      <Card className="portal-module-empty" role="alert">
        <span className="portal-module-empty__icon portal-module-empty__icon--danger">
          <AlertTriangle size={24} strokeWidth={1.75} />
        </span>
        <p className="portal-module-empty__title">
          {error || t.portal.contracts.detailLoadFailed}
        </p>
        <div className="portal-detail-error-actions">
          <Link to="/contracts" className={buttonClassName({ variant: 'secondary' })}>
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{t.portal.contracts.backToContracts}</span>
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

  const handleSubmitForm = async (payload: ContractPayload) => {
    try {
      if (formMode === 'edit') {
        await update(contract.id, payload);
        setFormMode(null);
        refresh();
      } else if (formMode === 'renew') {
        const renewed = await create(payload);
        setFormMode(null);
        navigate(`/contracts/${renewed.id}`);
      }
    } catch {
      // 422 errors displayed inside ContractFormModal
    }
  };

  const handleAttachDevices = async (deviceIds: number[]) => {
    try {
      await attachDevices(contract.id, deviceIds);
      setPickerOpen(false);
      refresh();
    } catch {
      // 422 under device_ids stays on ContractDevicePickerModal
    }
  };

  const handleConfirmDetach = async () => {
    if (!detachingDevice) {
      return;
    }
    try {
      await detachDevice(contract.id, detachingDevice.id);
      setDetachingDevice(null);
      refresh();
    } catch {
      // 422 errors surface inside ConfirmDialog
    }
  };

  const deviceColumns: readonly DataTableColumn<ContractCoveredDevice>[] = [
    {
      key: 'name',
      header: t.portal.devices.columns.name,
      render: (row) => (
        <div className="portal-entity-cell">
          <Link to={`/devices/${row.id}`} className="portal-entity-cell__link">
            {row.name}
          </Link>
          <SerialNumber value={row.serial_number} className="portal-entity-cell__code" />
        </div>
      ),
    },
    {
      key: 'category',
      header: t.portal.devices.columns.category,
      render: (row) => <span>{row.category_label}</span>,
    },
    {
      key: 'status',
      header: t.portal.devices.columns.status,
      render: (row) => (
        <StatusBadge status={row.status} label={row.status_label} />
      ),
    },
    {
      key: 'actions',
      truncate: false,
      header: t.portal.common.actions,
      align: 'end',
      width: '140px',
      sortable: false,
      render: (row) =>
        canManage ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<Unlink size={15} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => {
              clearMutationError();
              setDetachingDevice(row);
            }}
          >
            {t.portal.contracts.detail.detachBtn}
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="portal-contracts-screen">
      <PageHeader
        backAction={
          <Link to="/contracts" className="portal-back-link">
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{t.portal.contracts.backToContracts}</span>
          </Link>
        }
        title={<span className="portal-cell-ltr">{contract.reference}</span>}
        subtitle={
          contract.reference_parts ? (
            <span title={t.contracts.referenceDecodedLabel}>
              {describeReference(contract.reference_parts, t.contracts.referenceDecoded, (n) => formatNumber(n, locale))}
            </span>
          ) : undefined
        }
        meta={
          <StatusBadge
            status={contract.status}
            label={contract.status_label}
          />
        }
        actions={
          canManage ? (
          <>
            <Button
              type="button"
              variant="secondary"
              icon={<RotateCw size={16} strokeWidth={1.75} />}
              onClick={() => {
                clearMutationError();
                setFormMode('renew');
              }}
            >
              {t.portal.contracts.actions.renew}
            </Button>

            <Button
              type="button"
              variant="secondary"
              icon={<Edit3 size={16} strokeWidth={1.75} />}
              onClick={() => {
                clearMutationError();
                setFormMode('edit');
              }}
            >
              {t.portal.contracts.actions.edit}
            </Button>
          </>
          ) : undefined
        }
      />

      {/* Contract metadata & coverage notes */}
      <Card>
        <div className="portal-detail-meta-grid">
          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <Building2 size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.contracts.fields.customer}</span>
            </span>
            <span className="portal-detail-meta-item__value">
              {contract.customer ? (
                <Link
                  to={`/customers/${contract.customer.id}`}
                  className="portal-entity-cell__link"
                >
                  {contract.customer.name}
                </Link>
              ) : (
                t.portal.common.notSpecified
              )}
            </span>
          </div>

          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.contracts.fields.coverageType}</span>
            </span>
            <span className="portal-detail-meta-item__value">
              {contract.coverage_type_label}
            </span>
          </div>

          {contract.coverage_type === 'certificate' ? (
            <div className="portal-detail-meta-item">
              <span className="portal-detail-meta-item__label">
                <Hash size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{t.portal.contracts.fields.certificateNumber}</span>
              </span>
              <span className="portal-detail-meta-item__value portal-cell-ltr">
                {contract.certificate_number}
              </span>
            </div>
          ) : null}

          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <Calendar size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.contracts.fields.startsAt}</span>
            </span>
            <span className="portal-detail-meta-item__value">
              {formatDate(contract.starts_at, locale)}
            </span>
          </div>

          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <Calendar size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.contracts.fields.endsAt}</span>
            </span>
            <span className="portal-detail-meta-item__value">
              {formatDate(contract.ends_at, locale)}
            </span>
          </div>

          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <span>{t.portal.contracts.columns.daysRemaining}</span>
            </span>
            <div className="portal-detail-meta-item__value">
              <DaysRemaining days={contract.warranty_days_remaining} />
            </div>
          </div>

          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <Coins size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.contracts.fields.value}</span>
            </span>
            <span className="portal-detail-meta-item__value portal-cell-ltr">
              {contract.value !== null && contract.value !== ''
                ? formatNumber(Number(contract.value), locale)
                : t.portal.common.notSpecified}
            </span>
          </div>
        </div>

        <div className="portal-contract-notes-box">
          <span className="portal-contract-notes-box__label">
            <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{t.portal.contracts.detail.notesTitle}</span>
          </span>
          <p className="portal-contract-notes-box__text">
            {contract.coverage_notes || t.portal.contracts.detail.noNotes}
          </p>
        </div>
      </Card>

      {/* Covered Devices Section */}
      <section className="portal-contract-devices-section">
        <div className="portal-section-header">
          <div className="portal-section-header__title-group">
            <h2 className="portal-section-header__title">
              {t.portal.contracts.detail.coveredDevicesTitle}
            </h2>
            <span className="portal-count-badge">
              {formatNumber(coveredDevices.length, locale)}
            </span>
          </div>

          {canManage ? (
            <Button
              type="button"
              variant="primary"
              icon={<Plus size={16} strokeWidth={1.75} />}
              onClick={() => {
                clearMutationError();
                setPickerOpen(true);
              }}
            >
              {t.portal.contracts.detail.addDevicesBtn}
            </Button>
          ) : null}
        </div>

        <DataTable
          columns={deviceColumns}
          rows={coveredDevices}
          loading={loading}
          emptyState={
            <p className="portal-tab-empty">
              {t.portal.contracts.detail.emptyCoveredDevices}
            </p>
          }
        />
      </section>

      <ContractFormModal
        key={formMode ? `${formMode}-${contract.id}` : 'closed'}
        open={formMode !== null}
        mode={formMode ?? 'edit'}
        initialContract={contract}
        customers={dropdownCustomers}
        saving={saving}
        apiError={formMode !== null ? mutationError : null}
        onSubmit={handleSubmitForm}
        onClose={() => {
          setFormMode(null);
          clearMutationError();
        }}
      />

      <ContractDevicePickerModal
        key={pickerOpen ? `picker-${contract.id}` : 'picker-closed'}
        open={pickerOpen}
        customerId={contract.customer_id}
        startsAt={contract.starts_at}
        endsAt={contract.ends_at}
        acting={acting}
        apiError={pickerOpen ? mutationError : null}
        onAttach={handleAttachDevices}
        onClose={() => {
          setPickerOpen(false);
          clearMutationError();
        }}
      />

      <ConfirmDialog
        tone="danger"
        open={Boolean(detachingDevice)}
        title={t.portal.contracts.detail.confirmDetachTitle}
        message={
          detachingDevice
            ? interpolate(t.portal.contracts.detail.confirmDetachMessage, {
                name: detachingDevice.name,
                reference: contract.reference,
              })
            : ''
        }
        confirmLabel={t.portal.contracts.detail.confirmDetachBtn}
        loading={acting}
        apiError={detachingDevice ? mutationError : null}
        onConfirm={handleConfirmDetach}
        onClose={() => {
          setDetachingDevice(null);
          clearMutationError();
        }}
      />
    </div>
  );
}

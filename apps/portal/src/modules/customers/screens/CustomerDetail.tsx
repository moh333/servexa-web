import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Cpu,
  Edit3,
  FileText,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
} from 'lucide-react';
import {
  buttonClassName,
  Button,
  Card,
  DataTable,
  DaysRemaining,
  PageHeader,
  Spinner,
  StatusBadge,
  Tabs,
  apiError,
  formatDate,
  formatNumber,
  useLocale,
  type DataTableColumn,
  type TabItem,
  useRole,
  SerialNumber,
  contractLabel,
} from '@servexa/shared';
import {
  listCustomerContracts,
  listCustomerDevices,
  listCustomerVisits,
} from '../api/customers.api';
import { CustomerFormModal } from '../components/CustomerFormModal';
import { useCustomer } from '../hooks/useCustomer';
import { useCustomerMutations } from '../hooks/useCustomerMutations';
import { useCustomerTab } from '../hooks/useCustomerTab';
import type {
  CustomerPayload,
  CustomerTabContract,
  CustomerTabDevice,
  CustomerTabVisit,
} from '../types';
import '../customers.css';
import { Coverage } from '../../../ui/Coverage';

type CustomerDetailTabKey = 'contracts' | 'devices' | 'visits';

export function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  // Keyed so navigating between customers resets every tab's state.
  return <CustomerDetailView key={id} customerId={Number(id)} />;
}

function CustomerDetailView({ customerId }: { customerId: number }) {
  const { locale, dir, t } = useLocale();
  const { can } = useRole();

  const { customer, loading, error, refresh } = useCustomer(customerId);
  const { saving, mutationError, clearMutationError, update } =
    useCustomerMutations();

  const [editOpen, setEditOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] =
    useState<CustomerDetailTabKey>('contracts');

  // Each tab is enabled on first open and owns its own request.
  const [openedTabs, setOpenedTabs] = useState<
    Record<CustomerDetailTabKey, boolean>
  >({ contracts: true, devices: false, visits: false });

  const handleTabChange = (nextTab: CustomerDetailTabKey) => {
    setActiveTab(nextTab);
    setOpenedTabs((prev) =>
      prev[nextTab] ? prev : { ...prev, [nextTab]: true },
    );
  };

  const contractsSlice = useCustomerTab<CustomerTabContract>(
    openedTabs.contracts,
    (page) => listCustomerContracts(customerId, page),
    (err) => apiError(err, t.portal.contracts.loadFailed).message,
  );
  const devicesSlice = useCustomerTab<CustomerTabDevice>(
    openedTabs.devices,
    (page) => listCustomerDevices(customerId, page),
    (err) => apiError(err, t.portal.devices.loadFailed).message,
  );
  const visitsSlice = useCustomerTab<CustomerTabVisit>(
    openedTabs.visits,
    (page) => listCustomerVisits(customerId, page),
    (err) => apiError(err, t.errors.visitsLoadFailed).message,
  );

  const handleUpdateCustomer = async (payload: CustomerPayload) => {
    if (!customer) {
      return;
    }
    try {
      await update(customer.id, payload);
      setEditOpen(false);
      refresh();
    } catch {
      // 422 errors displayed inside CustomerFormModal
    }
  };

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (loading && !customer) {
    return (
      <div className="portal-detail-loading">
        <Spinner size="md" />
      </div>
    );
  }

  if (error || !customer) {
    return (
      <Card className="portal-module-empty" role="alert">
        <span className="portal-module-empty__icon portal-module-empty__icon--danger">
          <AlertTriangle size={24} strokeWidth={1.75} />
        </span>
        <p className="portal-module-empty__title">
          {error || t.portal.customers.detailLoadFailed}
        </p>
        <div className="portal-detail-error-actions">
          <Link to="/customers" className={buttonClassName({ variant: 'secondary' })}>
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{t.portal.customers.backToCustomers}</span>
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

  const tabItems: readonly TabItem<CustomerDetailTabKey>[] = [
    {
      key: 'contracts',
      label: t.portal.customers.tabs.contracts,
      count: contractsSlice.initialized
        ? contractsSlice.total
        : customer.active_contracts_count,
      icon: <FileText size={16} strokeWidth={1.75} />,
    },
    {
      key: 'devices',
      label: t.portal.customers.tabs.devices,
      count: devicesSlice.initialized
        ? devicesSlice.total
        : customer.devices_count,
      icon: <Cpu size={16} strokeWidth={1.75} />,
    },
    {
      key: 'visits',
      label: t.portal.customers.tabs.visits,
      count: visitsSlice.initialized ? visitsSlice.total : undefined,
      icon: <Calendar size={16} strokeWidth={1.75} />,
    },
  ];

  const contractColumns: readonly DataTableColumn<CustomerTabContract>[] = [
    {
      key: 'reference',
      header: t.portal.contracts.columns.reference,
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
      render: (row) => <Coverage coverage={row} />,
    },
    {
      key: 'starts_at',
      header: t.portal.contracts.columns.startsAt,
      render: (row) => <span>{formatDate(row.starts_at, locale)}</span>,
    },
    {
      key: 'ends_at',
      header: t.portal.contracts.columns.endsAt,
      render: (row) => <span>{formatDate(row.ends_at, locale)}</span>,
    },
    {
      key: 'days_remaining',
      header: t.portal.contracts.columns.daysRemaining,
      render: (row) => <DaysRemaining days={row.warranty_days_remaining} />,
    },
    {
      key: 'device_count',
      header: t.portal.contracts.columns.deviceCount,
      numeric: true,
      render: (row) => (
        <span className="portal-figure-cell">
          {formatNumber(row.device_ids?.length ?? 0, locale)}
        </span>
      ),
    },
    {
      key: 'status',
      header: t.portal.contracts.columns.status,
      render: (row) => (
        <StatusBadge status={row.status} label={row.status_label} />
      ),
    },
  ];

  const deviceColumns: readonly DataTableColumn<CustomerTabDevice>[] = [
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
      key: 'model',
      header: t.portal.devices.columns.model,
      render: (row) => (
        <span>{row.model || t.portal.common.notSpecified}</span>
      ),
    },
    {
      key: 'category',
      header: t.portal.devices.columns.category,
      render: (row) => <span>{row.category_label}</span>,
    },
    {
      key: 'active_contract',
      header: t.portal.devices.columns.activeContract,
      render: (row) =>
        row.active_contract ? (
          <Link
            to={`/contracts/${row.active_contract.id}`}
            className="portal-entity-cell__link portal-cell-ltr"
          >
            {contractLabel(row.active_contract)}
          </Link>
        ) : (
          <span className="portal-muted-text">
            {t.portal.devices.noContractCell}
          </span>
        ),
    },
    {
      key: 'days_remaining',
      header: t.portal.devices.columns.daysRemaining,
      render: (row) => <DaysRemaining days={row.warranty_days_remaining} />,
    },
    {
      key: 'status',
      header: t.portal.devices.columns.status,
      render: (row) => (
        <StatusBadge status={row.status} label={row.status_label} />
      ),
    },
  ];

  const visitColumns: readonly DataTableColumn<CustomerTabVisit>[] = [
    {
      key: 'title',
      header: t.portal.devices.detail.visitColumns.title,
      render: (row) => (
        <span className="portal-entity-cell__name">{row.title}</span>
      ),
    },
    {
      key: 'device',
      header: t.portal.devices.detail.visitColumns.device,
      render: (row) =>
        row.device ? (
          <Link
            to={`/devices/${row.device.id}`}
            className="portal-entity-cell__link"
          >
            {row.device.name}
          </Link>
        ) : (
          <span>{t.portal.common.notSpecified}</span>
        ),
    },
    {
      key: 'type',
      header: t.portal.devices.detail.visitColumns.type,
      render: (row) => <span>{row.type_label}</span>,
    },
    {
      key: 'engineer',
      header: t.portal.devices.detail.visitColumns.engineer,
      render: (row) => (
        <span>{row.engineer_name || t.portal.common.notSpecified}</span>
      ),
    },
    {
      key: 'scheduled_at',
      header: t.portal.devices.detail.visitColumns.scheduledAt,
      render: (row) => <span>{formatDate(row.scheduled_at, locale)}</span>,
    },
    {
      key: 'completed_at',
      header: t.portal.devices.detail.visitColumns.completedAt,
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
      render: (row) => (
        <StatusBadge status={row.status} label={row.status_label} />
      ),
    },
  ];

  return (
    <div className="portal-customers-screen">
      <PageHeader
        backAction={
          <Link to="/customers" className="portal-back-link">
            <BackIcon size={16} strokeWidth={1.75} />
            <span>{t.portal.customers.backToCustomers}</span>
          </Link>
        }
        title={customer.name}
        meta={
          customer.code ? (
            <span className="portal-code-pill">{customer.code}</span>
          ) : null
        }
        actions={
          can('manage_customers') ? (
            <Button
              type="button"
              variant="secondary"
              icon={<Edit3 size={16} strokeWidth={1.75} />}
              onClick={() => {
                clearMutationError();
                setEditOpen(true);
              }}
            >
              {t.portal.customers.actions.edit}
            </Button>
          ) : undefined
        }
      />

      {/* Customer summary card */}
      <Card>
        <div className="portal-detail-meta-grid">
          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <MapPin size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.customers.fields.governorate}</span>
            </span>
            <span className="portal-detail-meta-item__value">
              {customer.governorate || t.portal.common.notSpecified}
            </span>
          </div>

          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <Navigation size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.customers.fields.city}</span>
            </span>
            <span className="portal-detail-meta-item__value">
              {customer.city || t.portal.common.notSpecified}
            </span>
          </div>

          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <MapPin size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.customers.fields.address}</span>
            </span>
            <span className="portal-detail-meta-item__value">
              {customer.address || t.portal.common.notSpecified}
            </span>
          </div>

          <div className="portal-detail-meta-item">
            <span className="portal-detail-meta-item__label">
              <Phone size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{t.portal.customers.fields.phone}</span>
            </span>
            <span className="portal-detail-meta-item__value portal-cell-ltr">
              {customer.phone || t.portal.common.notSpecified}
            </span>
          </div>
        </div>
      </Card>

      <Tabs
        items={tabItems}
        activeKey={activeTab}
        onChange={handleTabChange}
        ariaLabel={t.portal.customers.tabs.ariaLabel}
      />

      {activeTab === 'contracts' ? (
        <div role="tabpanel">
          <DataTable
            columns={contractColumns}
            rows={contractsSlice.items}
            loading={contractsSlice.loading || !contractsSlice.initialized}
            pagination={{
              currentPage: contractsSlice.currentPage,
              lastPage: contractsSlice.lastPage,
              total: contractsSlice.total,
              onPageChange: contractsSlice.setPage,
            }}
            emptyState={
              <p className="portal-tab-empty">
                {contractsSlice.error ||
                  t.portal.customers.tabs.emptyContracts}
              </p>
            }
          />
        </div>
      ) : null}

      {activeTab === 'devices' ? (
        <div role="tabpanel">
          <DataTable
            columns={deviceColumns}
            rows={devicesSlice.items}
            loading={devicesSlice.loading || !devicesSlice.initialized}
            pagination={{
              currentPage: devicesSlice.currentPage,
              lastPage: devicesSlice.lastPage,
              total: devicesSlice.total,
              onPageChange: devicesSlice.setPage,
            }}
            emptyState={
              <p className="portal-tab-empty">
                {devicesSlice.error || t.portal.customers.tabs.emptyDevices}
              </p>
            }
          />
        </div>
      ) : null}

      {activeTab === 'visits' ? (
        <div role="tabpanel">
          <DataTable
            columns={visitColumns}
            rows={visitsSlice.items}
            loading={visitsSlice.loading || !visitsSlice.initialized}
            pagination={{
              currentPage: visitsSlice.currentPage,
              lastPage: visitsSlice.lastPage,
              total: visitsSlice.total,
              onPageChange: visitsSlice.setPage,
            }}
            emptyState={
              <p className="portal-tab-empty">
                {visitsSlice.error || t.portal.customers.tabs.emptyVisits}
              </p>
            }
          />
        </div>
      ) : null}

      <CustomerFormModal
        key={editOpen ? `edit-${customer.id}` : 'closed'}
        open={editOpen}
        initialCustomer={customer}
        saving={saving}
        apiError={editOpen ? mutationError : null}
        onSubmit={handleUpdateCustomer}
        onClose={() => {
          setEditOpen(false);
          clearMutationError();
        }}
      />
    </div>
  );
}

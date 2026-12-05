import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Cpu,
  Edit3,
  Eye,
  Layers,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  DaysRemaining,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  formatNumber,
  interpolate,
  selectPlural,
  useDebounce,
  useLocale,
  type DataTableColumn,
  type DataTableSortState,
  useRole,
  SerialNumber,
} from '@servexa/shared';
import { ImportFilterBanner, useImportFilter } from '../../imports';
import { useCustomersDropdown } from '../../customers';
import { useContractAlertDays } from '../../settings';
import { DeviceFormModal } from '../components/DeviceFormModal';
import { DEVICE_CATEGORIES, DEVICE_STATUSES } from '../constants';
import { useDeviceMutations } from '../hooks/useDeviceMutations';
import type { DeviceOrderBy } from '../api/devices.api';
import { useDevices } from '../hooks/useDevices';
import type {
  Device,
  DeviceCategoryValue,
  DevicePayload,
  DeviceStatusValue,
  DeviceWarrantyFilter,
} from '../types';
import '../devices.css';

const WARRANTY_STATES: readonly Exclude<DeviceWarrantyFilter, 'uncontracted'>[] = [
  'active',
  'expiring',
  'expired',
  'none',
];

/** Sortable column keys and the API orderBy each one sends. */
const SORT_COLUMN_ORDER_BY: Partial<Record<string, DeviceOrderBy>> = {
  name: 'name',
  days_remaining: 'warranty_ends_at',
};

export function DevicesList() {
  const { locale, t } = useLocale();
  const { can } = useRole();
  const canManage = can('manage_devices');
  const canDelete = can('delete_devices');
  const alertDays = useContractAlertDays();

  const [searchInput, setSearchInput] = useState<string>('');
  const [customerFilter, setCustomerFilter] = useState<number | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<
    DeviceCategoryValue | ''
  >('');
  const [statusFilter, setStatusFilter] = useState<DeviceStatusValue | ''>('');
  // ?warranty=none etc. arrives from the dashboard's attention cards
  const [searchParams] = useSearchParams();
  const [warrantyFilter, setWarrantyFilter] = useState<
    DeviceWarrantyFilter | ''
  >(
    () =>
      WARRANTY_STATES.find((state) => state === searchParams.get('warranty')) ??
      '',
  );
  const [page, setPage] = useState<number>(1);
  const { importId, clear: clearImportFilter } = useImportFilter();
  // Sorting is done by the API across all pages, not on the loaded page.
  const [sort, setSort] = useState<DataTableSortState | null>(null);
  const sortOrderBy = sort ? SORT_COLUMN_ORDER_BY[sort.key] : undefined;

  const debouncedSearch = useDebounce(searchInput, 300);

  const {
    devices,
    summary,
    currentPage,
    lastPage,
    total,
    loading,
    error,
    refresh,
  } = useDevices({
    importId,
    customerId: customerFilter,
    category: categoryFilter,
    status: statusFilter,
    warranty: warrantyFilter,
    search: debouncedSearch,
    page,
    orderBy: sortOrderBy,
    direction: sortOrderBy ? sort?.direction : undefined,
  });

  const { customers } = useCustomersDropdown();

  const {
    saving,
    acting,
    mutationError,
    clearMutationError,
    create,
    update,
    remove,
  } = useDeviceMutations();

  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [deletingDevice, setDeletingDevice] = useState<Device | null>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openMenuId === null) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        setOpenMenuId(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openMenuId]);

  const uncoveredActive = warrantyFilter === 'none';

  const handleOpenCreate = () => {
    clearMutationError();
    setEditingDevice(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (device: Device) => {
    setOpenMenuId(null);
    clearMutationError();
    setEditingDevice(device);
    setFormOpen(true);
  };

  const handleSubmitForm = async (payload: DevicePayload) => {
    try {
      if (editingDevice) {
        await update(editingDevice.id, payload);
      } else {
        await create(payload);
      }
      setFormOpen(false);
      setEditingDevice(null);
      refresh();
    } catch {
      // 422 errors stay on the form modal via mutationError
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDevice) {
      return;
    }
    try {
      await remove(deletingDevice.id);
      setDeletingDevice(null);
      refresh();
    } catch {
      // error surfaces in ConfirmDialog
    }
  };

  const columns: readonly DataTableColumn<Device>[] = [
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
      sortable: false,
      header: t.portal.devices.columns.model,
      render: (row) => (
        <span className="portal-cell-ltr">
          {row.model || t.portal.common.notSpecified}
        </span>
      ),
    },
    {
      key: 'customer',
      sortable: false,
      header: t.portal.devices.columns.customer,
      render: (row) =>
        row.customer ? (
          <Link
            to={`/customers/${row.customer.id}`}
            className="portal-entity-cell__link"
          >
            {row.customer.name}
          </Link>
        ) : (
          <span>{t.portal.common.notSpecified}</span>
        ),
    },
    {
      key: 'category',
      sortable: false,
      header: t.portal.devices.columns.category,
      render: (row) => <span>{row.category_label}</span>,
    },
    {
      key: 'active_contract',
      header: t.portal.devices.columns.activeContract,
      sortable: false,
      render: (row) =>
        row.active_contract ? (
          <Link
            to={`/contracts/${row.active_contract.id}`}
            className="portal-entity-cell__link portal-cell-ltr"
          >
            {row.active_contract.reference}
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
      sortable: false,
      header: t.portal.devices.columns.status,
      render: (row) => (
        <StatusBadge status={row.status} label={row.status_label} />
      ),
    },
    {
      key: 'actions',
      header: t.portal.devices.columns.actions,
      align: 'end',
      width: '88px',
      sortable: false,
      render: (row) => {
        const isOpen = openMenuId === row.id;
        return (
          <div
            ref={isOpen ? menuRef : undefined}
            className="portal-row-actions"
          >
            <button
              type="button"
              className="portal-row-actions__trigger"
              aria-label={t.portal.devices.actions.menuAria}
              aria-expanded={isOpen}
              aria-haspopup="menu"
              onClick={() =>
                setOpenMenuId((prev) => (prev === row.id ? null : row.id))
              }
            >
              <MoreHorizontal size={18} strokeWidth={1.75} />
            </button>

            {isOpen ? (
              <div className="portal-row-actions__menu" role="menu">
                <Link
                  to={`/devices/${row.id}`}
                  role="menuitem"
                  className="portal-row-actions__item"
                  onClick={() => setOpenMenuId(null)}
                >
                  <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t.portal.devices.actions.view}</span>
                </Link>
                {canManage ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="portal-row-actions__item"
                    onClick={() => handleOpenEdit(row)}
                  >
                    <Edit3 size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>{t.portal.devices.actions.edit}</span>
                  </button>
                ) : null}
                {canDelete ? (
                  <>
                    <div className="portal-user-menu__divider" />
                    <button
                      type="button"
                      role="menuitem"
                      className="portal-row-actions__item portal-row-actions__item--danger"
                      onClick={() => {
                        setOpenMenuId(null);
                        clearMutationError();
                        setDeletingDevice(row);
                      }}
                    >
                      <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>{t.portal.devices.actions.delete}</span>
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="portal-devices-screen">
      <PageHeader
        title={t.portal.devices.title}
        subtitle={t.portal.devices.subtitle}
        actions={
          canManage ? (
            <Button
              type="button"
              variant="primary"
              icon={<Plus size={18} strokeWidth={1.75} />}
              onClick={handleOpenCreate}
            >
              {t.portal.devices.addDevice}
            </Button>
          ) : undefined
        }
      />

      <button
        type="button"
        aria-pressed={uncoveredActive}
        className={`portal-uncovered-card ${uncoveredActive ? 'portal-uncovered-card--active' : ''}`.trim()}
        onClick={() => {
          setWarrantyFilter(uncoveredActive ? '' : 'none');
          setPage(1);
        }}
      >
        <span className="portal-uncovered-card__icon" aria-hidden="true">
          <ShieldAlert size={22} strokeWidth={1.75} />
        </span>
        <span className="portal-uncovered-card__text">
          <span className="portal-uncovered-card__label">
            {t.portal.devices.uncoveredQuickFilter}
          </span>
          <span className="portal-uncovered-card__hint">
            {t.portal.devices.uncoveredQuickFilterHint}
          </span>
        </span>
        <span className="portal-uncovered-card__count">
          {summary
            ? formatNumber(summary.devices_without_active_contract, locale)
            : '—'}
        </span>
      </button>

      {importId ? (
        <ImportFilterBanner
          importId={importId}
          onClear={() => {
            clearImportFilter();
            setPage(1);
          }}
        />
      ) : null}

      <section
        className="portal-devices-toolbar"
        aria-label={t.portal.devices.title}
      >
        <div className="portal-devices-toolbar__search">
          <Input
            type="search"
            placeholder={t.portal.devices.searchPlaceholder}
            aria-label={t.portal.devices.searchPlaceholder}
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            leadingIcon={<Search size={20} strokeWidth={1.75} />}
          />
        </div>

        <div className="portal-devices-toolbar__filter">
          <Select
            aria-label={t.portal.devices.filterCustomer}
            value={customerFilter === '' ? '' : String(customerFilter)}
            onChange={(e) => {
              setCustomerFilter(e.target.value ? Number(e.target.value) : '');
              setPage(1);
            }}
            leadingIcon={<Building2 size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.devices.allCustomers}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="portal-devices-toolbar__filter">
          <Select
            aria-label={t.portal.devices.filterCategory}
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as DeviceCategoryValue | '');
              setPage(1);
            }}
            leadingIcon={<Layers size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.devices.allCategories}</option>
            {DEVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t.devices.categories[c]}
              </option>
            ))}
          </Select>
        </div>

        <div className="portal-devices-toolbar__filter">
          <Select
            aria-label={t.portal.devices.filterStatus}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as DeviceStatusValue | '');
              setPage(1);
            }}
            leadingIcon={<Cpu size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.devices.allStatuses}</option>
            {DEVICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.devices.statuses[s]}
              </option>
            ))}
          </Select>
        </div>

        <div className="portal-devices-toolbar__filter">
          <Select
            aria-label={t.portal.devices.filterWarranty}
            value={warrantyFilter}
            onChange={(e) => {
              setWarrantyFilter(e.target.value as DeviceWarrantyFilter | '');
              setPage(1);
            }}
            leadingIcon={<ShieldCheck size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.devices.allWarranties}</option>
            {WARRANTY_STATES.map((w) => (
              <option key={w} value={w}>
                {w === 'expiring'
                  ? selectPlural(t.portal.devices.warrantyExpiringWithin, alertDays, locale)
                  : t.portal.devices.warrantyStates[w]}
              </option>
            ))}
          </Select>
        </div>
      </section>

      {error ? (
        <Card className="portal-module-empty" role="alert">
          <span className="portal-module-empty__icon portal-module-empty__icon--danger">
            <AlertTriangle size={24} strokeWidth={1.75} />
          </span>
          <p className="portal-module-empty__title">{error}</p>
          <Button
            type="button"
            variant="secondary"
            icon={<RefreshCw size={16} strokeWidth={1.75} />}
            onClick={refresh}
          >
            {t.dashboard.retry}
          </Button>
        </Card>
      ) : (
        <DataTable
          columns={columns}
          rows={devices}
          loading={loading}
          sort={sort}
          onSortChange={(nextSort) => {
            setSort(nextSort);
            setPage(1);
          }}
          pagination={{
            currentPage,
            lastPage,
            total,
            onPageChange: setPage,
          }}
          emptyState={
            <div className="portal-module-empty">
              <span className="portal-module-empty__icon" aria-hidden="true">
                <Cpu size={24} strokeWidth={1.75} />
              </span>
              <h2 className="portal-module-empty__title">
                {t.portal.devices.emptyTitle}
              </h2>
              <p className="portal-module-empty__description">
                {t.portal.devices.emptyDescription}
              </p>
            </div>
          }
        />
      )}

      <DeviceFormModal
        key={
          editingDevice
            ? `edit-${editingDevice.id}`
            : formOpen
              ? 'create-open'
              : 'closed'
        }
        open={formOpen}
        initialDevice={editingDevice}
        customers={customers}
        saving={saving}
        apiError={formOpen ? mutationError : null}
        onSubmit={handleSubmitForm}
        onClose={() => {
          setFormOpen(false);
          setEditingDevice(null);
          clearMutationError();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingDevice)}
        title={t.portal.devices.actions.confirmDeleteTitle}
        message={
          deletingDevice
            ? interpolate(t.portal.devices.actions.confirmDeleteMessage, {
                name: deletingDevice.name,
              })
            : ''
        }
        confirmLabel={t.portal.devices.actions.confirmDeleteBtn}
        loading={acting}
        apiError={deletingDevice ? mutationError : null}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeletingDevice(null);
          clearMutationError();
        }}
      />
    </div>
  );
}

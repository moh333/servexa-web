import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CalendarX,
  Clock,
  Edit3,
  Eye,
  FileText,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Shield,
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
  COVERAGE_TYPES,
  formatDate,
  formatNumber,
  interpolate,
  selectPlural,
  useDebounce,
  useLocale,
  type CoverageType,
  type DataTableColumn,
  type DataTableSortState,
  useRole,
} from '@servexa/shared';
import { MenuItem, MenuSeparator, RowMenu } from '../../../ui/Menu';
import { ImportFilterBanner, useImportFilter } from '../../imports';
import { useCustomersDropdown } from '../../customers';
import { useContractAlertDays } from '../../settings';
import { ContractFormModal } from '../components/ContractFormModal';
import { useContractMutations } from '../hooks/useContractMutations';
import type { ContractOrderBy } from '../api/contracts.api';
import { useContracts } from '../hooks/useContracts';
import type {
  Contract,
  ContractPayload,
  ContractStatusValue,
} from '../types';
import '../contracts.css';
import { Coverage } from '../../../ui/Coverage';

const CONTRACT_STATUS_OPTIONS: readonly ContractStatusValue[] = [
  'active',
  'expired',
  'cancelled',
];

const SERVER_SORTABLE_COLUMNS: readonly ContractOrderBy[] = [
  'reference',
  'starts_at',
  'ends_at',
];

function isServerSortableColumn(key: string): key is ContractOrderBy {
  return (SERVER_SORTABLE_COLUMNS as readonly string[]).includes(key);
}

function isContractRenewable(contract: Contract, alertDays: number): boolean {
  if (contract.status === 'expired') {
    return true;
  }
  if (
    contract.status === 'active' &&
    contract.warranty_days_remaining !== null &&
    contract.warranty_days_remaining <= alertDays
  ) {
    return true;
  }
  return false;
}

export function ContractsList() {
  const { locale, t } = useLocale();
  const { can } = useRole();
  const canManage = can('manage_contracts');
  const canDelete = can('delete_contracts');

  // Filters can arrive in the URL, e.g. from the dashboard's attention cards
  const [searchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<ContractStatusValue | ''>(
    () => {
      const status = searchParams.get('status');
      return status === 'active' || status === 'expired' || status === 'cancelled'
        ? status
        : '';
    },
  );
  const [customerFilter, setCustomerFilter] = useState<number | ''>('');
  const [coverageTypeFilter, setCoverageTypeFilter] = useState<
    CoverageType | ''
  >('');
  const alertDays = useContractAlertDays();
  // Any positive window in the link turns the chip on; the chip itself uses the tenant's window
  const [expiringOnly, setExpiringOnly] = useState<boolean>(
    () => Number(searchParams.get('expiring_within')) > 0,
  );
  const [unrenewedOnly, setUnrenewedOnly] = useState<boolean>(
    () => searchParams.get('unrenewed') === '1',
  );
  const [page, setPage] = useState<number>(1);
  const { importId, clear: clearImportFilter } = useImportFilter();
  // Default sort: ends_at ascending (what lapses soonest belongs on top).
  // Sorting is done by the API across all pages, not on the loaded page.
  const [sort, setSort] = useState<DataTableSortState>({
    key: 'ends_at',
    direction: 'asc',
  });

  const debouncedSearch = useDebounce(searchInput, 300);

  const {
    contracts,
    currentPage,
    lastPage,
    total,
    loading,
    error,
    refresh,
  } = useContracts({
    importId,
    customerId: customerFilter,
    status: statusFilter,
    coverageType: coverageTypeFilter,
    expiringWithin: expiringOnly ? alertDays : null,
    unrenewed: unrenewedOnly,
    search: debouncedSearch,
    page,
    orderBy: isServerSortableColumn(sort.key) ? sort.key : 'ends_at',
    direction: sort.direction,
  });

  const { customers: dropdownCustomers } = useCustomersDropdown();

  const {
    saving,
    acting,
    mutationError,
    clearMutationError,
    create,
    update,
    remove,
  } = useContractMutations();

  const [formState, setFormState] = useState<{
    open: boolean;
    mode: 'create' | 'edit' | 'renew';
    contract: Contract | null;
  }>({
    open: false,
    mode: 'create',
    contract: null,
  });

  const [deletingContract, setDeletingContract] = useState<Contract | null>(
    null,
  );
  const [openMenuContractId, setOpenMenuContractId] = useState<number | null>(
    null,
  );
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openMenuContractId === null) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        event.target instanceof Node &&
        !menuContainerRef.current.contains(event.target)
      ) {
        setOpenMenuContractId(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuContractId(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openMenuContractId]);

  const handleOpenCreate = () => {
    clearMutationError();
    setFormState({
      open: true,
      mode: 'create',
      contract: null,
    });
  };

  const handleOpenEdit = (contract: Contract) => {
    setOpenMenuContractId(null);
    clearMutationError();
    setFormState({
      open: true,
      mode: 'edit',
      contract,
    });
  };

  const handleOpenRenew = (contract: Contract) => {
    setOpenMenuContractId(null);
    clearMutationError();
    setFormState({
      open: true,
      mode: 'renew',
      contract,
    });
  };

  const handleSubmitForm = async (payload: ContractPayload) => {
    try {
      if (formState.mode === 'edit' && formState.contract) {
        await update(formState.contract.id, payload);
      } else {
        await create(payload);
      }
      setFormState({ open: false, mode: 'create', contract: null });
      refresh();
    } catch {
      // 422 errors stay on ContractFormModal via mutationError
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingContract) {
      return;
    }
    try {
      await remove(deletingContract.id);
      setDeletingContract(null);
      refresh();
    } catch {
      // 422 errors surface on ConfirmDialog
    }
  };

  const columns: readonly DataTableColumn<Contract>[] = [
    {
      key: 'reference',
      header: t.portal.contracts.columns.reference,
      render: (row) => (
        <Link
          to={`/contracts/${row.id}`}
          className="portal-entity-cell__link portal-cell-ltr"
        >
          {row.reference}
        </Link>
      ),
    },
    {
      key: 'customer',
      sortable: false,
      header: t.portal.contracts.columns.customer,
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
      key: 'coverage_type',
      sortable: false,
      header: t.portal.contracts.columns.coverageType,
      maxWidth: '9rem',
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
      sortable: false,
      header: t.portal.contracts.columns.daysRemaining,
      render: (row) => <DaysRemaining days={row.warranty_days_remaining} />,
    },
    {
      key: 'device_count',
      sortable: false,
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
      sortable: false,
      header: t.portal.contracts.columns.status,
      render: (row) => (
        <StatusBadge status={row.status} label={row.status_label} />
      ),
    },
    {
      key: 'actions',
      truncate: false,
      header: t.portal.contracts.columns.actions,
      align: 'end',
      width: '132px',
      sortable: false,
      render: (row) => {
        const isOpen = openMenuContractId === row.id;
        const renewable = canManage && isContractRenewable(row, alertDays);

        return (
          <div className="portal-contract-actions-cell">
            {renewable ? (
              <Button
                variant="secondary"
                size="sm"
                icon={<RotateCw size={14} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => handleOpenRenew(row)}
              >
                {t.portal.contracts.actions.renew}
              </Button>
            ) : null}

            <RowMenu
              open={isOpen}
              label={t.portal.contracts.actions.menuAria}
              containerRef={isOpen ? menuContainerRef : undefined}
              onToggle={() =>
                setOpenMenuContractId((prev) =>
                  prev === row.id ? null : row.id,
                )
              }
            >
              <MenuItem
                to={`/contracts/${row.id}`}
                icon={<Eye size={16} strokeWidth={1.75} aria-hidden="true" />}
                onSelect={() => setOpenMenuContractId(null)}
              >
                {t.portal.contracts.actions.view}
              </MenuItem>

              {canManage ? (
                <>
                  <MenuItem
                    icon={<RotateCw size={16} strokeWidth={1.75} aria-hidden="true" />}
                    onSelect={() => handleOpenRenew(row)}
                  >
                    {t.portal.contracts.actions.renew}
                  </MenuItem>

                  <MenuItem
                    icon={<Edit3 size={16} strokeWidth={1.75} aria-hidden="true" />}
                    onSelect={() => handleOpenEdit(row)}
                  >
                    {t.portal.contracts.actions.edit}
                  </MenuItem>
                </>
              ) : null}

              {canDelete ? (
                <>
                  <MenuSeparator />
                  <MenuItem
                    tone="danger"
                    icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
                    onSelect={() => {
                      setOpenMenuContractId(null);
                      clearMutationError();
                      setDeletingContract(row);
                    }}
                  >
                    {t.portal.contracts.actions.delete}
                  </MenuItem>
                </>
              ) : null}
            </RowMenu>
          </div>
        );
      },
    },
  ];

  return (
    <div className="portal-contracts-screen">
      <PageHeader
        title={t.portal.contracts.title}
        subtitle={t.portal.contracts.subtitle}
        actions={
          canManage ? (
            <Button
              type="button"
              variant="primary"
              icon={<Plus size={18} strokeWidth={1.75} />}
              onClick={handleOpenCreate}
            >
              {t.portal.contracts.addContract}
            </Button>
          ) : undefined
        }
      />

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
        className="portal-contracts-toolbar"
        aria-label={t.portal.contracts.title}
      >
        <div className="portal-contracts-toolbar__search">
          <Input
            type="search"
            placeholder={t.portal.contracts.searchPlaceholder}
            aria-label={t.portal.contracts.searchPlaceholder}
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            leadingIcon={<Search size={20} strokeWidth={1.75} />}
          />
        </div>

        <div className="portal-contracts-toolbar__filter">
          <Select
            aria-label={t.portal.contracts.filterCustomer}
            value={customerFilter === '' ? '' : String(customerFilter)}
            onChange={(e) => {
              setCustomerFilter(
                e.target.value ? Number(e.target.value) : '',
              );
              setPage(1);
            }}
            leadingIcon={<Building2 size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.contracts.allCustomers}</option>
            {dropdownCustomers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.code ? `(${c.code})` : ''}
              </option>
            ))}
          </Select>
        </div>

        <div className="portal-contracts-toolbar__filter">
          <Select
            aria-label={t.portal.contracts.filterStatus}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ContractStatusValue | '');
              setPage(1);
            }}
            leadingIcon={<Shield size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.contracts.allStatuses}</option>
            {CONTRACT_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {t.portal.contracts.statuses[st]}
              </option>
            ))}
          </Select>
        </div>

        <div className="portal-contracts-toolbar__filter">
          <Select
            aria-label={t.portal.contracts.filterCoverageType}
            value={coverageTypeFilter}
            onChange={(e) => {
              setCoverageTypeFilter(e.target.value as CoverageType | '');
              setPage(1);
            }}
            leadingIcon={<FileText size={18} strokeWidth={1.75} />}
          >
            <option value="">{t.portal.contracts.allCoverageTypes}</option>
            {COVERAGE_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.portal.contracts.coverageTypes[type]}
              </option>
            ))}
          </Select>
        </div>

        <Button
          variant="secondary"
          pressed={expiringOnly}
          icon={<Clock size={16} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() => {
            setExpiringOnly((prev) => !prev);
            setPage(1);
          }}
        >
          {selectPlural(t.portal.contracts.expiringWithinChip, alertDays, locale)}
        </Button>

        <Button
          variant="secondary"
          pressed={unrenewedOnly}
          icon={<CalendarX size={16} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() => {
            setUnrenewedOnly((prev) => !prev);
            setPage(1);
          }}
        >
          {t.portal.contracts.unrenewedChip}
        </Button>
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
          rows={contracts}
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
                <FileText size={24} strokeWidth={1.75} />
              </span>
              <h2 className="portal-module-empty__title">
                {t.portal.contracts.emptyTitle}
              </h2>
              <p className="portal-module-empty__description">
                {t.portal.contracts.emptyDescription}
              </p>
            </div>
          }
        />
      )}

      <ContractFormModal
        key={
          formState.open
            ? `${formState.mode}-${formState.contract?.id ?? 'new'}`
            : 'closed'
        }
        open={formState.open}
        mode={formState.mode}
        initialContract={formState.contract}
        customers={dropdownCustomers}
        saving={saving}
        apiError={formState.open ? mutationError : null}
        onSubmit={handleSubmitForm}
        onClose={() => {
          setFormState({ open: false, mode: 'create', contract: null });
          clearMutationError();
        }}
      />

      <ConfirmDialog
        tone="danger"
        open={Boolean(deletingContract)}
        title={t.portal.contracts.actions.confirmDeleteTitle}
        message={
          deletingContract
            ? interpolate(t.portal.contracts.actions.confirmDeleteMessage, {
                reference: deletingContract.reference,
              })
            : ''
        }
        confirmLabel={t.portal.contracts.actions.confirmDeleteBtn}
        loading={acting}
        apiError={deletingContract ? mutationError : null}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeletingContract(null);
          clearMutationError();
        }}
      />
    </div>
  );
}

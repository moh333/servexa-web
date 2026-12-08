import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  Button,
  DataTable,
  DaysRemaining,
  PageHeader,
  StatusBadge,
  apiError,
  formatDate,
  interpolate,
  useLocale,
  useRole,
  type DataTableColumn,
  type DataTableSortState,
  SerialNumber,
  contractLabel,
} from '@servexa/shared';
import {
  getWarrantySummaryWithWindow,
  listDevices,
  type Device,
  type DeviceWarrantySummary,
} from '../../devices';
import {
  ContractFormModal,
  getContract,
  useContractMutations,
  type Contract,
  type ContractPayload,
} from '../../contracts';
import { useCustomersDropdown } from '../../customers';
import { WarrantySummaryBar } from '../components/WarrantySummaryBar';
import {
  DEFAULT_SEGMENT,
  WARRANTY_SEGMENTS,
  type WarrantySegment,
} from '../types';
import '../warranties.css';

type SortDirection = 'asc' | 'desc';

const SORT_KEY = 'days_remaining';

/**
 * The renewal worklist: every device sits in exactly one segment, by its
 * latest contract, and the segment counts are the summary's.
 */
export function WarrantiesWorklist() {
  const { locale, t } = useLocale();
  const tw = t.portal.warrantiesWorklist;
  const { can } = useRole();
  const canRenew = can('manage_contracts');
  const [searchParams, setSearchParams] = useSearchParams();

  const segment: WarrantySegment =
    WARRANTY_SEGMENTS.find((item) => item === searchParams.get('segment')) ??
    DEFAULT_SEGMENT;
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  // Days remaining, soonest first, unless flipped
  const direction: SortDirection = searchParams.get('dir') === 'desc' ? 'desc' : 'asc';

  const [reloadTick, setReloadTick] = useState<number>(0);

  // The table
  const listKey = `${segment}|${page}|${direction}|${reloadTick}|${locale}`;
  const [rows, setRows] = useState<Device[]>([]);
  const [lastPage, setLastPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [listLoadedKey, setListLoadedKey] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listDevices({
      warranty: segment,
      page,
      orderBy: 'warranty_ends_at',
      direction,
    })
      .then((res) => {
        if (active) {
          setRows(res.data);
          setLastPage(res.meta.last_page);
          setTotal(res.meta.total);
          setListError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setRows([]);
          setListError(apiError(err, tw.loadFailed).message);
        }
      })
      .finally(() => {
        if (active) {
          setListLoadedKey(listKey);
        }
      });
    return () => {
      active = false;
    };
  }, [segment, page, direction, listKey, tw.loadFailed]);

  // The summary bar: counts and the alert window they used
  const [summary, setSummary] = useState<DeviceWarrantySummary | null>(null);
  const [alertDays, setAlertDays] = useState<number | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getWarrantySummaryWithWindow()
      .then((res) => {
        if (active) {
          setSummary(res.summary);
          setAlertDays(res.alertDays);
          setSummaryError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setSummaryError(apiError(err, tw.summaryLoadFailed).message);
        }
      });
    return () => {
      active = false;
    };
  }, [reloadTick, locale, tw.summaryLoadFailed]);

  const updateParams = (next: { segment?: WarrantySegment; page?: number; dir?: SortDirection }) => {
    const params = new URLSearchParams(searchParams);
    const nextSegment = next.segment ?? segment;
    const nextPage = next.page ?? 1;
    const nextDir = next.dir ?? direction;
    if (nextSegment === DEFAULT_SEGMENT) {
      params.delete('segment');
    } else {
      params.set('segment', nextSegment);
    }
    if (nextPage > 1) {
      params.set('page', String(nextPage));
    } else {
      params.delete('page');
    }
    if (nextDir === 'desc') {
      params.set('dir', 'desc');
    } else {
      params.delete('dir');
    }
    setSearchParams(params, { replace: true });
  };

  // Renewal: load the contract, then open the same form the contract page uses
  const { customers } = useCustomersDropdown();
  const { create, saving, mutationError, clearMutationError } = useContractMutations();
  const [renewing, setRenewing] = useState<Contract | null>(null);
  const [loadingRenewalFor, setLoadingRenewalFor] = useState<number | null>(null);
  const [renewLoadError, setRenewLoadError] = useState<string | null>(null);
  const [renewed, setRenewed] = useState<Contract | null>(null);

  const startRenewal = async (contractId: number) => {
    setRenewLoadError(null);
    setRenewed(null);
    setLoadingRenewalFor(contractId);
    try {
      const contract = await getContract(contractId);
      clearMutationError();
      setRenewing(contract);
    } catch (err: unknown) {
      setRenewLoadError(apiError(err, tw.renewLoadFailed).message);
    } finally {
      setLoadingRenewalFor(null);
    }
  };

  const submitRenewal = async (payload: ContractPayload) => {
    try {
      const created = await create(payload);
      setRenewing(null);
      setRenewed(created);
      // The device moves to another segment: refresh both the list and the counts
      setReloadTick((tick) => tick + 1);
    } catch {
      // 422s, overlaps included, are shown inside the form
    }
  };

  const loading = listLoadedKey !== listKey;

  const columns: readonly DataTableColumn<Device>[] = [
    {
      key: 'device',
      sortable: false,
      header: tw.columns.device,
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
      key: 'customer',
      sortable: false,
      header: tw.columns.customer,
      render: (row) =>
        row.customer ? (
          <Link to={`/customers/${row.customer.id}`} className="portal-entity-cell__link">
            {row.customer.name}
          </Link>
        ) : (
          <span className="portal-muted-text">{t.portal.common.notSpecified}</span>
        ),
    },
    {
      key: 'model',
      sortable: false,
      header: tw.columns.model,
      render: (row) => (
        <span className="portal-cell-ltr">{row.model || t.portal.common.notSpecified}</span>
      ),
    },
    {
      key: 'contract',
      sortable: false,
      header: tw.columns.contract,
      render: (row) =>
        row.latest_contract ? (
          <Link
            to={`/contracts/${row.latest_contract.id}`}
            className="portal-entity-cell__link portal-cell-ltr"
          >
            {contractLabel(row.latest_contract)}
          </Link>
        ) : (
          <span className="portal-muted-text">{t.portal.devices.noContractCell}</span>
        ),
    },
    {
      key: 'ends_at',
      sortable: false,
      header: tw.columns.endsAt,
      render: (row) =>
        row.warranty_ends_at ? (
          <span>{formatDate(row.warranty_ends_at, locale)}</span>
        ) : (
          <span className="portal-muted-text">—</span>
        ),
    },
    {
      key: SORT_KEY,
      header: tw.columns.daysRemaining,
      sortable: true,
      render: (row) => <DaysRemaining days={row.warranty_days_remaining} />,
    },
    {
      key: 'status',
      sortable: false,
      header: tw.columns.status,
      render: (row) => <StatusBadge status={row.status} label={row.status_label} />,
    },
    ...(canRenew
      ? [
          {
            key: 'actions',
            truncate: false,
            sortable: false,
            header: tw.columns.actions,
            align: 'end' as const,
            render: (row: Device) =>
              row.latest_contract ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="portal-warranty-renew"
                  loading={loadingRenewalFor === row.latest_contract.id}
                  disabled={loadingRenewalFor !== null}
                  aria-label={interpolate(tw.renewAria, {
                    reference: contractLabel(row.latest_contract),
                  })}
                  icon={<RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={() => {
                    if (row.latest_contract) {
                      void startRenewal(row.latest_contract.id);
                    }
                  }}
                >
                  {tw.renew}
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  const sort: DataTableSortState = { key: SORT_KEY, direction };

  return (
    <div className="portal-warranties-screen">
      <PageHeader title={tw.title} subtitle={tw.subtitle} />

      {summaryError ? (
        <div className="portal-alert portal-alert--error" role="alert">
          <AlertCircle size={20} strokeWidth={1.75} />
          <span>{summaryError}</span>
        </div>
      ) : null}

      <WarrantySummaryBar
        summary={summary}
        alertDays={alertDays}
        active={segment}
        onSelect={(next) => updateParams({ segment: next })}
      />

      {renewed ? (
        <div className="portal-alert portal-alert--success" role="status">
          <CheckCircle2 size={20} strokeWidth={1.75} />
          <span>
            {interpolate(tw.renewed, { reference: contractLabel(renewed) })}{' '}
            <Link to={`/contracts/${renewed.id}`}>{tw.openRenewal}</Link>
          </span>
        </div>
      ) : null}

      {renewLoadError ? (
        <div className="portal-alert portal-alert--error" role="alert">
          <AlertCircle size={20} strokeWidth={1.75} />
          <span>{renewLoadError}</span>
        </div>
      ) : null}

      {listError ? (
        <div className="portal-alert portal-alert--error" role="alert">
          <AlertCircle size={20} strokeWidth={1.75} />
          <span>{listError}</span>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setReloadTick((tick) => tick + 1)}
          >
            {tw.retry}
          </Button>
        </div>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        loading={loading}
        emptyState={tw.empty[segment]}
        sort={sort}
        onSortChange={(next) =>
          updateParams({ dir: next.direction === 'desc' ? 'desc' : 'asc' })
        }
        pagination={{
          currentPage: page,
          lastPage,
          total,
          onPageChange: (nextPage) => updateParams({ page: nextPage }),
        }}
      />

      <ContractFormModal
        key={renewing ? `renew-${renewing.id}` : 'closed'}
        open={renewing !== null}
        mode="renew"
        initialContract={renewing}
        customers={customers}
        saving={saving}
        apiError={renewing ? mutationError : null}
        onSubmit={submitRenewal}
        onClose={() => {
          setRenewing(null);
          clearMutationError();
        }}
      />
    </div>
  );
}

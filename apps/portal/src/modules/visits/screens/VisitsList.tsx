import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CalendarCheck,
  ClipboardList,
  Edit3,
  Eye,
  Image as ImageIcon,
  Layers,
  Plus,
  RefreshCw,
  SkipForward,
  Trash2,
  UserCog,
  UserRound,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EngineerBadge,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  formatDate,
  formatNumber,
  formatTime,
  interpolate,
  useLocale,
  useRole,
  type DataTableColumn,
  type DataTableSortState,
  SerialNumber,
} from '@servexa/shared';
import { MenuItem, MenuSeparator, RowMenu } from '../../../ui/Menu';
import { useCustomersDropdown } from '../../customers';
import type { VisitOrderBy } from '../api/visits.api';
import { ReassignModal } from '../components/ReassignModal';
import { VisitFormModal } from '../components/VisitFormModal';
import { VisitsNav } from '../components/VisitsNav';
import { VISIT_STATUSES, VISIT_TYPES } from '../constants';
import { useEngineers } from '../hooks/useEngineers';
import { useVisitMutations } from '../hooks/useVisitMutations';
import { useVisits } from '../hooks/useVisits';
import type {
  NewVisitPayload,
  Visit,
  VisitPayload,
  VisitStatusValue,
  VisitTypeValue,
} from '../types';
import {
  canSkipVisit,
  formatDuration,
  isVisitOpen,
  localDayEndIso,
  localDayStartIso,
} from '../utils';
import '../visits.css';

/** Sortable column keys and the API orderBy each one sends. */
const SORT_COLUMN_ORDER_BY: Partial<Record<string, VisitOrderBy>> = {
  scheduled_at: 'scheduled_at',
  status: 'status',
};

export function VisitsList() {
  const { locale, t } = useLocale();
  const tv = t.portal.visits;
  const { can } = useRole();
  const canSchedule = can('schedule_visits') || can('manage_visits');
  const canDelete = can('manage_visits');
  const canFilterEngineer = can('view_all_visits');

  // Filters can arrive in the URL, e.g. ?status=scheduled&scheduled_to=YYYY-MM-DD
  const [searchParams] = useSearchParams();
  const dateParam = (key: string) => {
    const value = searchParams.get(key) ?? '';
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  };
  const [statusFilter, setStatusFilter] = useState<VisitStatusValue | ''>(
    () => VISIT_STATUSES.find((s) => s === searchParams.get('status')) ?? '',
  );
  const [typeFilter, setTypeFilter] = useState<VisitTypeValue | ''>('');
  const [engineerFilter, setEngineerFilter] = useState<number | ''>('');
  const [customerFilter, setCustomerFilter] = useState<number | ''>('');
  const [fromDate, setFromDate] = useState<string>(() => dateParam('scheduled_from'));
  const [toDate, setToDate] = useState<string>(() => dateParam('scheduled_to'));
  const [page, setPage] = useState<number>(1);
  // Default order is the API's: scheduled_at ascending.
  const [sort, setSort] = useState<DataTableSortState | null>(null);
  const sortOrderBy = sort ? SORT_COLUMN_ORDER_BY[sort.key] : undefined;

  const { visits, currentPage, lastPage, total, loading, error, refresh } =
    useVisits({
      status: statusFilter,
      type: typeFilter,
      engineer_id: engineerFilter,
      customer_id: customerFilter,
      // Local day boundaries, so a 23:30 Cairo visit stays on its own day.
      scheduled_from: fromDate ? localDayStartIso(fromDate) : undefined,
      scheduled_to: toDate ? localDayEndIso(toDate) : undefined,
      page,
      orderBy: sortOrderBy,
      direction: sortOrderBy ? sort?.direction : undefined,
    });

  const { customers } = useCustomersDropdown();
  const { engineers } = useEngineers();
  const {
    saving,
    acting,
    mutationError,
    clearMutationError,
    create,
    update,
    skip,
    remove,
  } = useVisitMutations();

  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingVisit, setEditingVisit] = useState<Visit | null>(null);
  const [reassigningVisit, setReassigningVisit] = useState<Visit | null>(null);
  const [skippingVisit, setSkippingVisit] = useState<Visit | null>(null);
  const [deletingVisit, setDeletingVisit] = useState<Visit | null>(null);
  
  const hasFilters = Boolean(
    statusFilter || typeFilter || engineerFilter || customerFilter || fromDate || toDate,
  );

  const resetPage = () => setPage(1);

  const clearFilters = () => {
    setStatusFilter('');
    setTypeFilter('');
    setEngineerFilter('');
    setCustomerFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const visitName = (visit: Visit) =>
    visit.title || visit.device?.name || `#${visit.id}`;

  const handleSubmitForm = async (payload: VisitPayload | NewVisitPayload) => {
    try {
      if (editingVisit) {
        await update(editingVisit.id, payload);
      } else {
        await create(payload as NewVisitPayload);
      }
      setFormOpen(false);
      setEditingVisit(null);
      refresh();
    } catch {
      // 422 errors stay on the form modal via mutationError
    }
  };

  const handleReassign = async (payload: {
    engineer_id: number;
    scheduled_at: string;
  }) => {
    if (!reassigningVisit) {
      return;
    }
    try {
      await update(reassigningVisit.id, payload);
      setReassigningVisit(null);
      refresh();
    } catch {
      // 422 errors stay on the reassign modal
    }
  };

  const handleConfirmSkip = async () => {
    if (!skippingVisit) {
      return;
    }
    try {
      await skip(skippingVisit.id);
      setSkippingVisit(null);
      refresh();
    } catch {
      // error surfaces in ConfirmDialog
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingVisit) {
      return;
    }
    try {
      await remove(deletingVisit.id);
      setDeletingVisit(null);
      refresh();
    } catch {
      // error surfaces in ConfirmDialog
    }
  };

  const openAction = (setter: (visit: Visit) => void, visit: Visit) => {
    clearMutationError();
    setter(visit);
  };

  const columns: readonly DataTableColumn<Visit>[] = [
    {
      key: 'scheduled_at',
      header: tv.columns.scheduledAt,
      render: (row) => (
        <Link to={`/visits/${row.id}`} className="portal-visit-when">
          <span className="portal-visit-when__date">
            {row.scheduled_at ? formatDate(row.scheduled_at, locale) : t.visits.statuses.unscheduled}
          </span>
          <span className="portal-visit-when__time">
            {row.scheduled_at ? formatTime(row.scheduled_at, locale) : (row.due_month ?? '')}
          </span>
        </Link>
      ),
    },
    {
      key: 'reference',
      header: t.serviceRequests.columns.reference,
      sortable: false,
      render: (row) =>
        row.reference ? (
          <Link to={`/visits/requests/${row.request_id}`} className="portal-entity-cell__link">
            <bdi dir="ltr" className="portal-visit-ref">{row.reference}</bdi>
          </Link>
        ) : (
          <span className="portal-muted-text">{t.serviceRequests.noReference}</span>
        ),
    },
    {
      key: 'customer',
      header: tv.columns.customer,
      sortable: false,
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
      key: 'device',
      header: tv.columns.device,
      sortable: false,
      render: (row) =>
        row.device ? (
          <div className="portal-entity-cell">
            <Link
              to={`/devices/${row.device.id}`}
              className="portal-entity-cell__link"
            >
              {row.device.name}
            </Link>
            <SerialNumber value={row.device.serial_number} className="portal-entity-cell__code" />
          </div>
        ) : (
          <span>{t.portal.common.notSpecified}</span>
        ),
    },
    {
      key: 'engineer',
      header: tv.columns.engineer,
      sortable: false,
      render: (row) =>
        row.engineer_name ? (
          <EngineerBadge
            engineerId={row.engineer_id}
            name={row.engineer_name}
            size="sm"
            showName
          />
        ) : (
          <span>{t.portal.common.notSpecified}</span>
        ),
    },
    {
      key: 'type',
      header: tv.columns.type,
      sortable: false,
      render: (row) => <span>{row.type_label}</span>,
    },
    {
      key: 'status',
      header: tv.columns.status,
      render: (row) => (
        <StatusBadge status={row.status} label={row.status_label} />
      ),
    },
    {
      key: 'arrived_at',
      header: tv.columns.arrivedAt,
      sortable: false,
      render: (row) => (
        <span className={row.arrived_at ? '' : 'portal-muted-text'}>
          {row.arrived_at
            ? formatTime(row.arrived_at, locale)
            : t.portal.common.notSpecified}
        </span>
      ),
    },
    {
      key: 'duration',
      header: tv.columns.duration,
      sortable: false,
      render: (row) => {
        const duration = formatDuration(row.duration_minutes, tv, locale);
        return (
          <span className={duration ? '' : 'portal-muted-text'}>
            {duration ?? t.portal.common.notSpecified}
          </span>
        );
      },
    },
    {
      key: 'attachments',
      header: tv.columns.attachments,
      sortable: false,
      numeric: true,
      render: (row) => (
        <span
          className={`portal-visit-count ${row.attachments_count > 0 ? '' : 'portal-muted-text'}`.trim()}
        >
          <ImageIcon size={15} strokeWidth={1.75} aria-hidden="true" />
          {formatNumber(row.attachments_count, locale)}
        </span>
      ),
    },
    {
      key: 'actions',
      truncate: false,
      header: tv.columns.actions,
      align: 'end',
      width: '88px',
      sortable: false,
      render: (row) => {
        const open = isVisitOpen(row.status);
        return (
          <RowMenu
            label={tv.actions.menuAria}
          >
            <MenuItem
              to={`/visits/${row.id}`}
              icon={<Eye size={16} strokeWidth={1.75} aria-hidden="true" />}
            >
              {tv.actions.view}
            </MenuItem>
            {canSchedule && open ? (
              <>
                <MenuItem
                  icon={<Edit3 size={16} strokeWidth={1.75} aria-hidden="true" />}
                  onSelect={() =>
                    openAction((v) => {
                      setEditingVisit(v);
                      setFormOpen(true);
                    }, row)
                  }
                >
                  {tv.actions.edit}
                </MenuItem>
                <MenuItem
                  icon={<UserCog size={16} strokeWidth={1.75} aria-hidden="true" />}
                  onSelect={() => openAction(setReassigningVisit, row)}
                >
                  {tv.actions.reassign}
                </MenuItem>
              </>
            ) : null}
            {canSchedule && canSkipVisit(row.status) ? (
              <MenuItem
                icon={<SkipForward size={16} strokeWidth={1.75} aria-hidden="true" />}
                onSelect={() => openAction(setSkippingVisit, row)}
              >
                {tv.actions.skip}
              </MenuItem>
            ) : null}
            {canDelete ? (
              <>
                <MenuSeparator />
                <MenuItem
                  tone="danger"
                  icon={<Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
                  onSelect={() => openAction(setDeletingVisit, row)}
                >
                  {tv.actions.delete}
                </MenuItem>
              </>
            ) : null}
          </RowMenu>
        );
      },
    },
  ];

  return (
    <div className="portal-visits-screen">
      <PageHeader
        title={tv.title}
        subtitle={tv.subtitle}
        actions={
          canSchedule ? (
            <Button
              type="button"
              variant="primary"
              icon={<Plus size={18} strokeWidth={1.75} />}
              onClick={() => {
                clearMutationError();
                setEditingVisit(null);
                setFormOpen(true);
              }}
            >
              {tv.addVisit}
            </Button>
          ) : null
        }
      />

      <VisitsNav />

      <section className="portal-visits-toolbar" aria-label={tv.title}>
        <div className="portal-visits-toolbar__filter">
          <Select
            aria-label={tv.filters.status}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as VisitStatusValue | '');
              resetPage();
            }}
            leadingIcon={<CalendarCheck size={18} strokeWidth={1.75} />}
          >
            <option value="">{tv.filters.allStatuses}</option>
            {VISIT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tv.statuses[s]}
              </option>
            ))}
          </Select>
        </div>

        <div className="portal-visits-toolbar__filter">
          <Select
            aria-label={tv.filters.type}
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as VisitTypeValue | '');
              resetPage();
            }}
            leadingIcon={<Layers size={18} strokeWidth={1.75} />}
          >
            <option value="">{tv.filters.allTypes}</option>
            {VISIT_TYPES.map((value) => (
              <option key={value} value={value}>
                {tv.types[value]}
              </option>
            ))}
          </Select>
        </div>

        {canFilterEngineer ? (
          <div className="portal-visits-toolbar__filter">
            <Select
              aria-label={tv.filters.engineer}
              value={engineerFilter === '' ? '' : String(engineerFilter)}
              onChange={(e) => {
                setEngineerFilter(e.target.value ? Number(e.target.value) : '');
                resetPage();
              }}
              leadingIcon={<UserRound size={18} strokeWidth={1.75} />}
            >
              <option value="">{tv.filters.allEngineers}</option>
              {engineers.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </Select>
          </div>
        ) : null}

        <div className="portal-visits-toolbar__filter">
          <Select
            aria-label={tv.filters.customer}
            value={customerFilter === '' ? '' : String(customerFilter)}
            onChange={(e) => {
              setCustomerFilter(e.target.value ? Number(e.target.value) : '');
              resetPage();
            }}
            leadingIcon={<Building2 size={18} strokeWidth={1.75} />}
          >
            <option value="">{tv.filters.allCustomers}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="portal-visits-toolbar__date">
          <Input
            type="date"
            dir="ltr"
            label={tv.filters.from}
            value={fromDate}
            max={toDate || undefined}
            onChange={(e) => {
              setFromDate(e.target.value);
              resetPage();
            }}
          />
        </div>
        <div className="portal-visits-toolbar__date">
          <Input
            type="date"
            dir="ltr"
            label={tv.filters.to}
            value={toDate}
            min={fromDate || undefined}
            onChange={(e) => {
              setToDate(e.target.value);
              resetPage();
            }}
          />
        </div>

        {hasFilters ? (
          <Button type="button" variant="ghost" onClick={clearFilters}>
            {t.portal.common.clearFilters}
          </Button>
        ) : null}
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
          rows={visits}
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
                <ClipboardList size={24} strokeWidth={1.75} />
              </span>
              <h2 className="portal-module-empty__title">{tv.emptyTitle}</h2>
              <p className="portal-module-empty__description">
                {tv.emptyDescription}
              </p>
            </div>
          }
        />
      )}

      <VisitFormModal
        key={
          editingVisit
            ? `edit-${editingVisit.id}`
            : formOpen
              ? 'create-open'
              : 'closed'
        }
        open={formOpen}
        initialVisit={editingVisit}
        customers={customers}
        engineers={engineers}
        saving={saving}
        apiError={formOpen ? mutationError : null}
        onSubmit={handleSubmitForm}
        onClose={() => {
          setFormOpen(false);
          setEditingVisit(null);
          clearMutationError();
        }}
      />

      <ReassignModal
        key={reassigningVisit ? `reassign-${reassigningVisit.id}` : 'closed'}
        visit={reassigningVisit}
        engineers={engineers}
        saving={saving}
        apiError={reassigningVisit ? mutationError : null}
        onSubmit={handleReassign}
        onClose={() => {
          setReassigningVisit(null);
          clearMutationError();
        }}
      />

      <ConfirmDialog
        tone="danger"
        open={Boolean(skippingVisit)}
        title={tv.actions.confirmSkipTitle}
        message={
          skippingVisit
            ? interpolate(tv.actions.confirmSkipMessage, {
                title: visitName(skippingVisit),
              })
            : ''
        }
        confirmLabel={tv.actions.confirmSkipBtn}
        loading={acting}
        apiError={skippingVisit ? mutationError : null}
        onConfirm={handleConfirmSkip}
        onClose={() => {
          setSkippingVisit(null);
          clearMutationError();
        }}
      />

      <ConfirmDialog
        tone="danger"
        open={Boolean(deletingVisit)}
        title={tv.actions.confirmDeleteTitle}
        message={
          deletingVisit
            ? interpolate(tv.actions.confirmDeleteMessage, {
                title: visitName(deletingVisit),
              })
            : ''
        }
        confirmLabel={tv.actions.confirmDeleteBtn}
        loading={acting}
        apiError={deletingVisit ? mutationError : null}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeletingVisit(null);
          clearMutationError();
        }}
      />
    </div>
  );
}

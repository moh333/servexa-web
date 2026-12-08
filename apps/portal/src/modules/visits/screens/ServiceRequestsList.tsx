import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CircleDot,
  FileStack,
  Layers,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  AREA_CODES,
  Button,
  Card,
  DataTable,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  formatDate,
  formatNumber,
  useDebounce,
  useLocale,
  type AreaCode,
  type DataTableColumn,
  type ServiceRequestStatus,
  SerialNumber,
} from '@servexa/shared';
import { useCustomersDropdown } from '../../customers';
import { VisitsNav } from '../components/VisitsNav';
import { VISIT_TYPES } from '../constants';
import { useServiceRequests } from '../hooks/useServiceRequests';
import type { ServiceRequest, VisitTypeValue } from '../types';
import '../visits.css';

const STATUSES: readonly ServiceRequestStatus[] = ['open', 'closed'];

/** Service requests, filtered by type, status, governorate, customer and opening date. */
export function ServiceRequestsList() {
  const { locale, t } = useLocale();
  const ts = t.serviceRequests;
  const tf = ts.filters;

  const [search, setSearch] = useState<string>('');
  const [type, setType] = useState<VisitTypeValue | ''>('');
  const [status, setStatus] = useState<ServiceRequestStatus | ''>('');
  const [area, setArea] = useState<AreaCode | ''>('');
  const [customerId, setCustomerId] = useState<number | ''>('');
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const debouncedSearch = useDebounce(search.trim(), 300);

  const { requests, meta, loading, error, refresh } = useServiceRequests({
    search: debouncedSearch,
    type,
    status,
    area_code: area,
    customer_id: customerId,
    opened_from: from,
    opened_to: to,
    page,
  });
  const { customers } = useCustomersDropdown();

  const hasFilters = Boolean(search || type || status || area || customerId || from || to);
  const filtered = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };
  const clearFilters = () => {
    setSearch('');
    setType('');
    setStatus('');
    setArea('');
    setCustomerId('');
    setFrom('');
    setTo('');
    setPage(1);
  };

  const columns: readonly DataTableColumn<ServiceRequest>[] = [
    {
      key: 'reference',
      header: ts.columns.reference,
      sortable: false,
      render: (row) => (
        <Link to={`/visits/requests/${row.id}`} className="portal-entity-cell__link">
          {row.reference ? (
            <bdi dir="ltr" className="portal-visit-ref">{row.reference}</bdi>
          ) : (
            <span>{ts.noReference}</span>
          )}
        </Link>
      ),
    },
    {
      key: 'type',
      header: ts.columns.type,
      sortable: false,
      render: (row) => <span>{row.type_label}</span>,
    },
    {
      key: 'customer',
      header: ts.columns.customer,
      sortable: false,
      render: (row) =>
        row.customer ? (
          <Link to={`/customers/${row.customer.id}`} className="portal-entity-cell__link">
            {row.customer.name}
          </Link>
        ) : (
          <span>{t.portal.common.notSpecified}</span>
        ),
    },
    {
      key: 'device',
      header: ts.columns.device,
      sortable: false,
      render: (row) =>
        row.device ? (
          <div className="portal-entity-cell">
            <Link to={`/devices/${row.device.id}`} className="portal-entity-cell__link">
              {row.device.name}
            </Link>
            <SerialNumber value={row.device.serial_number} className="portal-entity-cell__code" />
          </div>
        ) : (
          <span>{t.portal.common.notSpecified}</span>
        ),
    },
    {
      key: 'area',
      header: ts.columns.area,
      sortable: false,
      render: (row) => (
        <span className={row.area_code ? '' : 'portal-muted-text'}>
          {row.area_code ? ts.areas[row.area_code] : t.portal.common.notSpecified}
        </span>
      ),
    },
    {
      key: 'opened_on',
      header: ts.columns.openedOn,
      sortable: false,
      render: (row) => <span>{formatDate(row.opened_on, locale)}</span>,
    },
    {
      key: 'visits',
      header: ts.columns.visits,
      sortable: false,
      numeric: true,
      render: (row) => <span>{formatNumber(row.visits_count, locale)}</span>,
    },
    {
      key: 'status',
      header: ts.columns.status,
      sortable: false,
      render: (row) => (
        <StatusBadge status={row.status === 'open' ? 'in_progress' : 'completed'} label={row.status_label} />
      ),
    },
  ];

  return (
    <div className="portal-visits-screen">
      <PageHeader title={ts.title} subtitle={ts.subtitle} />

      <VisitsNav />

      <section className="portal-visits-toolbar" aria-label={ts.title}>
        <div className="portal-visits-toolbar__filter">
          <Input
            aria-label={tf.search}
            placeholder={tf.search}
            value={search}
            dir="ltr"
            onChange={(e) => filtered(setSearch)(e.target.value)}
            leadingIcon={<Search size={18} strokeWidth={1.75} />}
          />
        </div>
        <div className="portal-visits-toolbar__filter">
          <Select
            aria-label={tf.type}
            value={type}
            onChange={(e) => filtered(setType)(e.target.value as VisitTypeValue | '')}
            leadingIcon={<Layers size={18} strokeWidth={1.75} />}
          >
            <option value="">{tf.allTypes}</option>
            {VISIT_TYPES.map((value) => (
              <option key={value} value={value}>
                {t.portal.visits.types[value]}
              </option>
            ))}
          </Select>
        </div>
        <div className="portal-visits-toolbar__filter">
          <Select
            aria-label={tf.status}
            value={status}
            onChange={(e) => filtered(setStatus)(e.target.value as ServiceRequestStatus | '')}
            leadingIcon={<CircleDot size={18} strokeWidth={1.75} />}
          >
            <option value="">{tf.allStatuses}</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {ts.statuses[value]}
              </option>
            ))}
          </Select>
        </div>
        <div className="portal-visits-toolbar__filter">
          <Select
            aria-label={tf.area}
            value={area}
            onChange={(e) => filtered(setArea)(e.target.value as AreaCode | '')}
            leadingIcon={<MapPin size={18} strokeWidth={1.75} />}
          >
            <option value="">{tf.allAreas}</option>
            {AREA_CODES.map((code) => (
              <option key={code} value={code}>
                {ts.areas[code]}
              </option>
            ))}
          </Select>
        </div>
        <div className="portal-visits-toolbar__filter">
          <Select
            aria-label={tf.customer}
            value={customerId === '' ? '' : String(customerId)}
            onChange={(e) => filtered(setCustomerId)(e.target.value ? Number(e.target.value) : '')}
            leadingIcon={<Building2 size={18} strokeWidth={1.75} />}
          >
            <option value="">{tf.allCustomers}</option>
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
            label={tf.from}
            value={from}
            max={to || undefined}
            onChange={(e) => filtered(setFrom)(e.target.value)}
          />
        </div>
        <div className="portal-visits-toolbar__date">
          <Input
            type="date"
            dir="ltr"
            label={tf.to}
            value={to}
            min={from || undefined}
            onChange={(e) => filtered(setTo)(e.target.value)}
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
          rows={requests}
          loading={loading}
          pagination={{
            currentPage: meta?.current_page ?? 1,
            lastPage: meta?.last_page ?? 1,
            total: meta?.total ?? 0,
            onPageChange: setPage,
          }}
          emptyState={
            <div className="portal-module-empty">
              <span className="portal-module-empty__icon" aria-hidden="true">
                <FileStack size={24} strokeWidth={1.75} />
              </span>
              <h2 className="portal-module-empty__title">{ts.emptyTitle}</h2>
              <p className="portal-module-empty__description">{ts.emptyDescription}</p>
            </div>
          }
        />
      )}
    </div>
  );
}

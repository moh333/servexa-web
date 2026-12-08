import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  Button,
  Card,
  DataTable,
  DateTimePicker,
  EngineerBadge,
  Input,
  PageHeader,
  Select,
  formatDate,
  formatNumber,
  formatTime,
  interpolate,
  isoToLocalDateKey,
  localDateTimeToIso,
  useDebounce,
  useLocale,
  type DataTableColumn,
  type ParsedApiError,
  SerialNumber,
  contractLabel,
} from '@servexa/shared';
import { useCustomersDropdown } from '../../customers';
import { useDevices } from '../../devices/hooks/useDevices';
import type { Device } from '../../devices/types';
import { BulkScheduleError, bulkCreateVisits } from '../api/visits.api';
import { VisitsNav } from '../components/VisitsNav';
import { BULK_MAX_DEVICES, VISIT_TYPES } from '../constants';
import { useEngineers } from '../hooks/useEngineers';
import type { VisitTypeValue } from '../types';
import { fieldErrorFrom } from '../utils';
import '../visits.css';

/** A selected device, kept even when it is no longer on the visible page. */
interface SelectedDevice {
  id: number;
  name: string;
  serial_number: string | null;
  customer_name: string | null;
  contract_reference: string | null;
}

function toSelected(device: Device): SelectedDevice {
  return {
    id: device.id,
    name: device.name,
    serial_number: device.serial_number,
    customer_name: device.customer?.name ?? null,
    contract_reference: device.active_contract?.reference ?? null,
  };
}

interface CreatedSummary {
  count: number;
  dateKey: string;
}

export function BulkSchedule() {
  const { locale, t } = useLocale();
  const tv = t.portal.visits;
  const ts = tv.schedule;

  // Schedule settings
  const [engineerId, setEngineerId] = useState<number | ''>('');
  const [type, setType] = useState<VisitTypeValue>('periodic_maintenance');
  const [start, setStart] = useState<string>('');
  const [intervalMinutes, setIntervalMinutes] = useState<string>('60');
  const [title, setTitle] = useState<string>('');

  // Device browser (same filters as the devices list)
  const [searchInput, setSearchInput] = useState<string>('');
  const [customerFilter, setCustomerFilter] = useState<number | ''>('');
  const [uncoveredOnly, setUncoveredOnly] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const debouncedSearch = useDebounce(searchInput, 300);

  const { devices, currentPage, lastPage, total, loading } = useDevices({
    customerId: customerFilter,
    category: '',
    status: '',
    warranty: uncoveredOnly ? 'none' : '',
    search: debouncedSearch,
    page,
  });
  const { customers } = useCustomersDropdown();
  const { engineers } = useEngineers();

  // Selection keeps the order devices were picked in: that is the visit order.
  const [selected, setSelected] = useState<SelectedDevice[]>([]);
  const [invalidIds, setInvalidIds] = useState<ReadonlySet<number>>(new Set());
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<ParsedApiError | null>(null);
  const [created, setCreated] = useState<CreatedSummary | null>(null);

  const selectedIds = useMemo(() => new Set(selected.map((d) => d.id)), [selected]);
  const atLimit = selected.length >= BULK_MAX_DEVICES;
  const interval = Math.max(0, Math.min(1440, Number(intervalMinutes) || 0));
  const startIso = start ? localDateTimeToIso(start) : '';
  const engineerName = engineers.find((e) => e.id === engineerId)?.name ?? null;

  const preview = useMemo(() => {
    if (!startIso) {
      return [];
    }
    const base = new Date(startIso).getTime();
    return selected.map((device, index) => ({
      device,
      at: new Date(base + index * interval * 60_000).toISOString(),
    }));
  }, [selected, startIso, interval]);

  const resetFeedback = () => {
    setSubmitError(null);
    setCreated(null);
  };

  const toggleDevice = (device: Device) => {
    resetFeedback();
    setSelected((prev) => {
      if (prev.some((d) => d.id === device.id)) {
        return prev.filter((d) => d.id !== device.id);
      }
      if (prev.length >= BULK_MAX_DEVICES) {
        return prev;
      }
      return [...prev, toSelected(device)];
    });
  };

  const removeDevice = (id: number) => {
    resetFeedback();
    setSelected((prev) => prev.filter((d) => d.id !== id));
    setInvalidIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const selectPage = () => {
    resetFeedback();
    setSelected((prev) => {
      const next = [...prev];
      for (const device of devices) {
        if (next.length >= BULK_MAX_DEVICES) {
          break;
        }
        if (!next.some((d) => d.id === device.id)) {
          next.push(toSelected(device));
        }
      }
      return next;
    });
  };

  const removeInvalid = () => {
    setSelected((prev) => prev.filter((d) => !invalidIds.has(d.id)));
    setInvalidIds(new Set());
    setSubmitError(null);
  };

  const canSubmit =
    engineerId !== '' && startIso !== '' && selected.length > 0 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) {
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    setCreated(null);
    setInvalidIds(new Set());
    try {
      const visits = await bulkCreateVisits({
        engineer_id: Number(engineerId),
        type,
        device_ids: selected.map((d) => d.id),
        scheduled_at: startIso,
        interval_minutes: interval,
        title: title.trim() ? title.trim() : null,
      });
      setCreated({ count: visits.length, dateKey: isoToLocalDateKey(startIso) });
      setSelected([]);
    } catch (err: unknown) {
      if (err instanceof BulkScheduleError) {
        setSubmitError(err.parsed);
        setInvalidIds(new Set(err.invalidDeviceIds));
      } else {
        setSubmitError({ message: t.errors.unexpectedError, errors: {} });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (key: string) => fieldErrorFrom(submitError, key);

  const deviceColumns: readonly DataTableColumn<Device>[] = [
    {
      key: 'select',
      header: <span className="ui-visually-hidden">{ts.columns.device}</span>,
      width: '48px',
      sortable: false,
      render: (row) => {
        const checked = selectedIds.has(row.id);
        return (
          <input
            type="checkbox"
            className="portal-checkbox"
            checked={checked}
            disabled={!checked && atLimit}
            onChange={() => toggleDevice(row)}
            aria-label={interpolate(ts.selectDevice, { name: row.name })}
          />
        );
      },
    },
    {
      key: 'device',
      header: ts.columns.device,
      sortable: false,
      render: (row) => (
        <div className="portal-entity-cell">
          <span className="portal-entity-cell__name">{row.name}</span>
          <SerialNumber value={row.serial_number} className="portal-entity-cell__code" />
          {invalidIds.has(row.id) ? (
            <span className="portal-invalid-tag">{ts.invalidBadge}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'customer',
      header: ts.columns.customer,
      sortable: false,
      render: (row) => (
        <span>{row.customer?.name ?? t.portal.common.notSpecified}</span>
      ),
    },
    {
      key: 'contract',
      header: ts.columns.contract,
      sortable: false,
      render: (row) =>
        row.active_contract ? (
          <span className="portal-cell-ltr">{contractLabel(row.active_contract)}</span>
        ) : (
          <span className="portal-muted-text">{tv.detail.noContract}</span>
        ),
    },
  ];

  return (
    <div className="portal-visits-screen">
      <PageHeader title={ts.title} subtitle={ts.subtitle} />
      <VisitsNav />

      <div className="portal-bulk-layout">
        <div className="portal-bulk-main">
          <Card>
            <h2 className="portal-section-title">{ts.settingsTitle}</h2>
            <div className="portal-modal-grid">
              <Select
                label={ts.engineer}
                value={engineerId === '' ? '' : String(engineerId)}
                onChange={(e) => {
                  resetFeedback();
                  setEngineerId(e.target.value ? Number(e.target.value) : '');
                }}
                error={fieldError('engineer_id')}
                required
              >
                <option value="">{tv.fields.selectEngineer}</option>
                {engineers.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </Select>
              <Select
                label={ts.type}
                value={type}
                onChange={(e) => setType(e.target.value as VisitTypeValue)}
                error={fieldError('type')}
                required
              >
                {VISIT_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {tv.types[value]}
                  </option>
                ))}
              </Select>
              <DateTimePicker
                label={ts.start}
                dateLabel={tv.fields.date}
                timeLabel={tv.fields.time}
                value={start}
                onChange={(value) => {
                  resetFeedback();
                  setStart(value);
                }}
                error={fieldError('scheduled_at')}
                required
              />
              <Input
                type="number"
                dir="ltr"
                inputMode="numeric"
                min={0}
                max={1440}
                step={5}
                label={ts.interval}
                value={intervalMinutes}
                onChange={(e) => setIntervalMinutes(e.target.value)}
                error={fieldError('interval_minutes')}
              />
              <Input
                label={ts.title}
                placeholder={tv.fields.titlePlaceholder}
                value={title}
                maxLength={255}
                onChange={(e) => setTitle(e.target.value)}
                error={fieldError('title')}
              />
            </div>
          </Card>

          <Card>
            <div className="portal-section-header">
              <h2 className="portal-section-header__title">{ts.devicesTitle}</h2>
              <span
                className={`portal-count-badge ${atLimit ? 'portal-count-badge--warning' : ''}`.trim()}
              >
                {interpolate(ts.selectedCount, {
                  n: formatNumber(selected.length, locale),
                  max: formatNumber(BULK_MAX_DEVICES, locale),
                })}
              </span>
            </div>

            <div className="portal-visits-toolbar">
              <div className="portal-visits-toolbar__search">
                <Input
                  type="search"
                  placeholder={ts.searchPlaceholder}
                  aria-label={ts.searchPlaceholder}
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setPage(1);
                  }}
                  leadingIcon={<Search size={20} strokeWidth={1.75} />}
                />
              </div>
              <div className="portal-visits-toolbar__filter">
                <Select
                  aria-label={ts.customer}
                  value={customerFilter === '' ? '' : String(customerFilter)}
                  onChange={(e) => {
                    setCustomerFilter(e.target.value ? Number(e.target.value) : '');
                    setPage(1);
                  }}
                  leadingIcon={<Building2 size={18} strokeWidth={1.75} />}
                >
                  <option value="">{ts.allCustomers}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                variant="secondary"
                pressed={uncoveredOnly}
                icon={<ShieldAlert size={16} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => {
                  setUncoveredOnly((v) => !v);
                  setPage(1);
                }}
              >
                {ts.uncoveredOnly}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={devices.length === 0 || atLimit}
                onClick={selectPage}
              >
                {ts.selectPage}
              </Button>
            </div>

            {atLimit ? (
              <p className="portal-inline-note" role="status">
                {interpolate(ts.maxReached, {
                  max: formatNumber(BULK_MAX_DEVICES, locale),
                })}
              </p>
            ) : null}

            <DataTable
              columns={deviceColumns}
              rows={devices}
              loading={loading}
              pagination={{ currentPage, lastPage, total, onPageChange: setPage }}
              emptyState={<p className="portal-tab-empty">{ts.noDevices}</p>}
            />
          </Card>
        </div>

        <aside className="portal-bulk-preview" aria-label={ts.previewTitle}>
          <Card>
            <div className="portal-section-header">
              <h2 className="portal-section-header__title">{ts.previewTitle}</h2>
              {selected.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    resetFeedback();
                    setSelected([]);
                    setInvalidIds(new Set());
                  }}
                >
                  {ts.clearSelection}
                </Button>
              ) : null}
            </div>

            {engineerId !== '' && engineerName ? (
              <EngineerBadge
                engineerId={Number(engineerId)}
                name={engineerName}
                showName
              />
            ) : null}

            {created ? (
              <div className="portal-alert portal-alert--success" role="status">
                <CheckCircle2 size={20} strokeWidth={1.75} />
                <div>
                  <p>
                    {interpolate(ts.created, {
                      n: formatNumber(created.count, locale),
                    })}
                  </p>
                  <Link to={`/visits/board?date=${created.dateKey}`} className="portal-entity-cell__link">
                    {ts.viewBoard}
                  </Link>
                </div>
              </div>
            ) : null}

            {submitError ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <div>
                  <p>{submitError.message}</p>
                  {fieldError('device_ids') && invalidIds.size === 0 ? (
                    <p>{fieldError('device_ids')}</p>
                  ) : null}
                  {invalidIds.size > 0 ? (
                    <>
                      <p>{ts.invalidHint}</p>
                      <Button type="button" variant="secondary" onClick={removeInvalid}>
                        {ts.removeInvalid}
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ) : null}

            {preview.length === 0 ? (
              <p className="portal-tab-empty">{ts.previewEmpty}</p>
            ) : (
              <>
                <p className="portal-muted-text">{ts.previewHint}</p>
                <ol className="portal-bulk-preview__list">
                  {preview.map(({ device, at }, index) => {
                    const invalid = invalidIds.has(device.id);
                    return (
                      <li
                        key={device.id}
                        className={`portal-bulk-preview__row ${invalid ? 'portal-bulk-preview__row--invalid' : ''}`.trim()}
                      >
                        <span className="portal-bulk-preview__index">
                          {formatNumber(index + 1, locale)}
                        </span>
                        <span className="portal-bulk-preview__time">
                          <span>{formatTime(at, locale)}</span>
                          <span className="portal-muted-text">{formatDate(at, locale)}</span>
                        </span>
                        <span className="portal-bulk-preview__device">
                          <span className="portal-entity-cell__name">{device.name}</span>
                          <span className="portal-entity-cell__code">
                            <SerialNumber value={device.serial_number} />
                          </span>
                          {device.customer_name ? (
                            <span className="portal-entity-cell__code">{device.customer_name}</span>
                          ) : null}
                          {invalid ? (
                            <span className="portal-invalid-tag">{ts.invalidBadge}</span>
                          ) : null}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          iconOnly
                          icon={<X size={16} strokeWidth={1.75} aria-hidden="true" />}
                          onClick={() => removeDevice(device.id)}
                          aria-label={interpolate(ts.removeFromSelection, {
                            name: device.name,
                          })}
                        />
                      </li>
                    );
                  })}
                </ol>
              </>
            )}

            <Button
              type="button"
              variant="primary"
              fullWidth
              loading={submitting}
              disabled={!canSubmit}
              onClick={handleSubmit}
            >
              {submitting
                ? ts.submitting
                : interpolate(ts.submit, { n: formatNumber(selected.length, locale) })}
            </Button>
          </Card>
        </aside>
      </div>
    </div>
  );
}

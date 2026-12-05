import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Ban, ExternalLink, Info, RotateCcw, UserCheck } from 'lucide-react';
import {
  Button,
  DataTable,
  Select,
  formatDate,
  formatNumber,
  interpolate,
  useLocale,
  type DataTableColumn,
  SerialNumber,
} from '@servexa/shared';
import type { EntityAction, ImportRow, RowOverride } from '../types';

export type RowFilter = 'all' | 'new' | 'existing' | 'errors' | 'conflicts';

const PAGE_SIZE = 50;

type ChipState = 'new' | 'existing' | 'duplicate' | 'conflict' | 'error';

function chipState(action: EntityAction, row: ImportRow): ChipState | null {
  if (action === 'new' || action === 'existing' || action === 'duplicate' || action === 'conflict') {
    return action;
  }
  return row.status === 'invalid' ? 'error' : null;
}

function hasNew(row: ImportRow): boolean {
  return [row.customer.action, row.device.action, row.contract.action].includes('new');
}

function matchesFilter(row: ImportRow, filter: RowFilter): boolean {
  switch (filter) {
    case 'new':
      return row.status === 'valid' && hasNew(row);
    case 'existing':
      return (row.status === 'valid' || row.status === 'duplicate') && !hasNew(row);
    case 'errors':
      return row.status === 'invalid';
    case 'conflicts':
      return row.status === 'conflict';
    default:
      return true;
  }
}

export interface CustomerOption {
  id: number;
  name: string;
  code: string | null;
}

export interface RowsTableProps {
  rows: readonly ImportRow[];
  /** With choices: the preview. Without: a committed import's results. */
  resolve?: {
    overrides: ReadonlyMap<number, RowOverride>;
    customers: readonly CustomerOption[];
    onChange: (rowNumber: number, override: RowOverride | null) => void;
    disabled: boolean;
  };
}

/**
 * Every row with what happens to its customer, device and contract, as
 * coloured chips, and why a row is left out. In the preview, rows that need
 * a decision carry a customer picker and a skip control.
 */
export function RowsTable({ rows, resolve }: RowsTableProps) {
  const { locale, t } = useLocale();
  const tp = t.portal.imports.preview;
  const [filter, setFilter] = useState<RowFilter>('all');
  const [page, setPage] = useState<number>(1);

  const counts = useMemo(
    () => ({
      all: rows.length,
      new: rows.filter((row) => matchesFilter(row, 'new')).length,
      existing: rows.filter((row) => matchesFilter(row, 'existing')).length,
      errors: rows.filter((row) => matchesFilter(row, 'errors')).length,
      conflicts: rows.filter((row) => matchesFilter(row, 'conflicts')).length,
    }),
    [rows],
  );

  const filtered = useMemo(() => rows.filter((row) => matchesFilter(row, filter)), [rows, filter]);
  const lastPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const chip = (entity: 'customer' | 'device' | 'contract', row: ImportRow): ReactNode => {
    const state = chipState(row[entity].action, row);
    if (state === null) {
      return null;
    }
    return (
      <span
        className={`portal-import-chip portal-import-chip--${state}`}
        aria-label={interpolate(tp.chipLabel, { entity: tp.entity[entity], state: tp.chips[state] })}
      >
        {tp.chips[state]}
      </span>
    );
  };

  const filters: RowFilter[] = ['all', 'new', 'existing', 'errors', ...(counts.conflicts > 0 ? (['conflicts'] as const) : [])];

  const resolveCell = (row: ImportRow): ReactNode => {
    if (!resolve) {
      return null;
    }
    const override = resolve.overrides.get(row.row_number);
    const chosenId = override?.customer_id;

    if (override?.skip) {
      return (
        <Button
          type="button"
          variant="ghost"
          icon={<RotateCcw size={14} strokeWidth={2} />}
          onClick={() => resolve.onChange(row.row_number, null)}
          disabled={resolve.disabled}
        >
          {tp.resolve.unskip}
        </Button>
      );
    }

    const skip = (
      <Button
        type="button"
        variant="ghost"
        icon={<Ban size={14} strokeWidth={2} />}
        onClick={() => resolve.onChange(row.row_number, { row_number: row.row_number, skip: true })}
        disabled={resolve.disabled}
      >
        {tp.resolve.skip}
      </Button>
    );

    if (chosenId !== undefined) {
      return (
        <div className="portal-import-resolve">
          <span className="portal-import-resolve__chosen">
            <UserCheck size={14} strokeWidth={2} aria-hidden="true" />
            {interpolate(tp.resolve.chosen, { name: row.customer.name ?? `#${chosenId}` })}
          </span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => resolve.onChange(row.row_number, null)}
            disabled={resolve.disabled}
          >
            {tp.resolve.undo}
          </Button>
        </div>
      );
    }

    if (row.status !== 'conflict') {
      return row.status === 'valid' || row.status === 'invalid' ? skip : null;
    }

    const candidateIds = new Set(row.customer.candidates.map((candidate) => candidate.id));
    const owner = row.device.action === 'conflict' ? row.device.owner : null;

    return (
      <div className="portal-import-resolve">
        {row.customer.action === 'conflict' ? (
          <>
            <p className="portal-import-resolve__why">{tp.resolve.customerConflict}</p>
            <Select
              aria-label={tp.resolve.pickCustomer}
              value=""
              onChange={(event) =>
                resolve.onChange(row.row_number, {
                  row_number: row.row_number,
                  customer_id: Number(event.target.value),
                })
              }
              disabled={resolve.disabled}
            >
              <option value="" disabled>
                {tp.resolve.choose}
              </option>
              <optgroup label={tp.resolve.candidates}>
                {row.customer.candidates.map((candidate) => (
                  <option key={candidate.id} value={String(candidate.id)}>
                    {candidate.code ? `${candidate.name} (${candidate.code})` : candidate.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label={tp.resolve.allCustomers}>
                {resolve.customers
                  .filter((customer) => !candidateIds.has(customer.id))
                  .map((customer) => (
                    <option key={customer.id} value={String(customer.id)}>
                      {customer.code ? `${customer.name} (${customer.code})` : customer.name}
                    </option>
                  ))}
              </optgroup>
            </Select>
          </>
        ) : null}
        {owner ? (
          <>
            <p className="portal-import-resolve__why">
              {interpolate(tp.resolve.deviceConflict, { name: owner.name ?? `#${owner.id}` })}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => resolve.onChange(row.row_number, { row_number: row.row_number, customer_id: owner.id })}
              disabled={resolve.disabled}
            >
              {interpolate(tp.resolve.useOwner, { name: owner.name ?? `#${owner.id}` })}
            </Button>
          </>
        ) : null}
        {skip}
      </div>
    );
  };

  const columns: DataTableColumn<ImportRow>[] = [
    {
      key: 'row',
      header: tp.columns.row,
      width: '64px',
      render: (row) => <span className="portal-import-rownum">{formatNumber(row.row_number, locale)}</span>,
    },
    {
      key: 'customer',
      header: tp.columns.customer,
      render: (row) => (
        <div className="portal-import-cell">
          {chip('customer', row)}
          <span className="portal-import-cell__primary">{row.customer.name ?? '—'}</span>
          {row.customer.code ? <span className="portal-import-cell__secondary" dir="ltr">{row.customer.code}</span> : null}
        </div>
      ),
    },
    {
      key: 'device',
      header: tp.columns.device,
      render: (row) => (
        <div className="portal-import-cell">
          {chip('device', row)}
          <SerialNumber value={row.device.serial_number} className="portal-import-cell__primary" />
          {row.device.model ? <span className="portal-import-cell__secondary" dir="ltr">{row.device.model}</span> : null}
        </div>
      ),
    },
    {
      key: 'contract',
      header: tp.columns.contract,
      render: (row) => (
        <div className="portal-import-cell">
          {chip('contract', row)}
          <span className="portal-import-cell__primary" dir="ltr">{row.contract.reference ?? '—'}</span>
          {row.contract.coverage_type_label ? (
            <span className="portal-import-cell__secondary">
              {row.contract.coverage_type_label}
              {row.contract.certificate_number ? ` · ${row.contract.certificate_number}` : ''}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'period',
      header: tp.columns.period,
      render: (row) =>
        row.contract.starts_at && row.contract.ends_at ? (
          <span className="portal-import-cell__secondary">
            {interpolate(tp.period, {
              from: formatDate(row.contract.starts_at, locale),
              to: formatDate(row.contract.ends_at, locale),
            })}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'outcome',
      header: tp.columns.outcome,
      render: (row) => (
        <div className="portal-import-outcome">
          <span className={`portal-import-status portal-import-status--${row.status}`}>{tp.status[row.status]}</span>
          {row.visit ? (
            <span className={`portal-import-visit portal-import-visit--${row.visit.action}`}>{row.visit.label}</span>
          ) : null}
          {row.errors.length > 0 ? (
            <ul className="portal-import-messages portal-import-messages--error">
              {row.errors.map((message, index) => {
                const contract = row.error_contracts?.[index] ?? null;
                return (
                  <li key={message}>
                    <AlertCircle size={14} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {message}
                      {contract ? (
                        <>
                          {' '}
                          {/* A new tab, so the preview and its choices survive */}
                          <Link
                            to={`/contracts/${contract.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="portal-import-messages__link"
                          >
                            {interpolate(tp.openContract, { reference: contract.reference })}
                            <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
                            <span className="ui-visually-hidden">{tp.opensInNewTab}</span>
                          </Link>
                        </>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {row.warnings.length > 0 ? (
            <ul className="portal-import-messages portal-import-messages--warning">
              {row.warnings.map((message) => (
                <li key={message}>
                  <Info size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{message}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {resolveCell(row)}
        </div>
      ),
    },
  ];

  return (
    <div className="portal-import-rows">
      <div className="portal-import-filters" role="group" aria-label={tp.filters.label}>
        {filters.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            className={`portal-quick-chip ${filter === key ? 'portal-quick-chip--active' : ''}`.trim()}
            onClick={() => {
              setFilter(key);
              setPage(1);
            }}
          >
            <span>{tp.filters[key]}</span>
            <span className="portal-import-filters__count">{formatNumber(counts[key], locale)}</span>
          </button>
        ))}
      </div>
      <DataTable
        columns={columns}
        rows={visible}
        rowKey={(row) => row.row_number}
        emptyState={<p className="portal-import-hint">{tp.noRows}</p>}
        pagination={
          lastPage > 1
            ? { currentPage, lastPage, total: filtered.length, onPageChange: setPage }
            : null
        }
        className="portal-import-table"
      />
    </div>
  );
}

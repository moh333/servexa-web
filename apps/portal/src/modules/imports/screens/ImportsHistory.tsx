import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, FileSpreadsheet, Plus, RefreshCw } from 'lucide-react';
import {
  buttonClassName,
  Button,
  Card,
  DataTable,
  PageHeader,
  apiError,
  isForbiddenError,
  formatDateTime,
  formatNumber,
  interpolate,
  useLocale,
  type DataTableColumn,
} from '@servexa/shared';
import { AccessDenied } from '../../../app/AccessDenied';
import { listImports } from '../api/imports.api';
import type { ImportRecord, PaginatedImports } from '../types';
import { formatMonth } from '../utils';
import '../imports.css';

/** Past imports, newest first; each opens its row results and revert control. */
export function ImportsHistory() {
  const { locale, t } = useLocale();
  const ti = t.portal.imports;
  const th = ti.history;
  const [page, setPage] = useState<number>(1);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [result, setResult] = useState<PaginatedImports | null>(null);
  const [loadedFor, setLoadedFor] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  // The API refused: signed in, but not allowed
  const [forbidden, setForbidden] = useState<boolean>(false);
  const requestKey = `${page}:${reloadKey}`;

  useEffect(() => {
    let active = true;
    listImports(page)
      .then((next) => {
        if (active) {
          setResult(next);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setForbidden(isForbiddenError(err));
          setError(apiError(err, th.loadFailed).message);
        }
      })
      .finally(() => {
        if (active) {
          setLoadedFor(`${page}:${reloadKey}`);
        }
      });
    return () => {
      active = false;
    };
  }, [page, reloadKey, th.loadFailed]);

  const n = (value: number) => formatNumber(value, locale);

  const columns: DataTableColumn<ImportRecord>[] = [
    {
      key: 'file',
      header: th.columns.file,
      render: (record) => (
        <Link to={`/imports/${record.id}`} className="portal-import-history__file">
          <FileSpreadsheet size={18} strokeWidth={1.75} aria-hidden="true" />
          <span dir="auto">{record.filename}</span>
        </Link>
      ),
    },
    { key: 'month', header: th.columns.month, render: (record) => formatMonth(record.period_month, locale) },
    { key: 'by', header: th.columns.by, render: (record) => record.uploaded_by.name ?? '—' },
    { key: 'when', header: th.columns.when, render: (record) => formatDateTime(record.created_at, locale) },
    {
      key: 'created',
      header: th.columns.created,
      render: (record) =>
        interpolate(th.counts, {
          customers: n(record.summary.customers_created ?? 0),
          devices: n(record.summary.devices_created ?? 0),
          contracts: n(record.summary.contracts_created ?? 0),
        }),
    },
    {
      key: 'status',
      header: th.columns.status,
      render: (record) => (
        <span className={`portal-import-status portal-import-status--${record.status === 'committed' ? 'valid' : 'skipped'}`}>
          {th.status[record.status]}
        </span>
      ),
    },
    {
      key: 'actions',
      truncate: false,
      header: th.columns.actions,
      render: (record) => (
        <div className="portal-import-history__actions">
          <Link to={`/imports/${record.id}`}>{th.open}</Link>
          {record.status === 'committed' ? <Link to={`/imports/${record.id}#revert`}>{th.revert}</Link> : null}
        </div>
      ),
    },
  ];

  if (forbidden) {
    return <AccessDenied />;
  }

  return (
    <div className="portal-import-screen">
      <PageHeader
        title={ti.title}
        subtitle={ti.subtitle}
        actions={
          <Link to="/imports/new" className={buttonClassName({ variant: 'primary' })}>
            <Plus size={18} strokeWidth={2} aria-hidden="true" />
            {ti.newImport}
          </Link>
        }
      />

      {error ? (
        <Card className="portal-import-error" role="alert">
          <AlertTriangle size={24} strokeWidth={1.75} aria-hidden="true" />
          <p>{error}</p>
          <Button variant="secondary" icon={<RefreshCw size={16} strokeWidth={1.75} />} onClick={() => setReloadKey((key) => key + 1)}>
            {t.portal.settings.retry}
          </Button>
        </Card>
      ) : (
        <Card>
          <h2 className="portal-import-section-title">{th.title}</h2>
          <DataTable
            columns={columns}
            rows={result?.data ?? []}
            rowKey={(record) => record.id}
            loading={loadedFor !== requestKey}
            emptyState={
              <div className="portal-import-empty">
                <FileSpreadsheet size={32} strokeWidth={1.5} aria-hidden="true" />
                <p className="portal-import-empty__title">{th.empty}</p>
                <p className="portal-import-hint">{th.emptyHint}</p>
                <Link to="/imports/new" className={buttonClassName({ variant: 'primary' })}>
                  <Plus size={18} strokeWidth={2} aria-hidden="true" />
                  {ti.newImport}
                </Link>
              </div>
            }
            pagination={
              result && result.meta.last_page > 1
                ? { currentPage: result.meta.current_page, lastPage: result.meta.last_page, total: result.meta.total, onPageChange: setPage }
                : null
            }
          />
        </Card>
      )}
    </div>
  );
}

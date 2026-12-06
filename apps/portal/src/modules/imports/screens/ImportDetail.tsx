import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Cpu,
  FileText,
  RefreshCw,
  Undo2,
} from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  PageHeader,
  Spinner,
  apiError,
  isForbiddenError,
  formatDateTime,
  formatNumber,
  interpolate,
  selectPlural,
  useLocale,
  type ParsedApiError,
} from '@servexa/shared';
import { AccessDenied } from '../../../app/AccessDenied';
import { getImport, revertImport } from '../api/imports.api';
import { RowsTable } from '../components/RowsTable';
import { StepIndicator } from '../components/StepIndicator';
import type { ImportRecord, RevertBlocker } from '../types';
import { createdItems, formatMonth, rejectionOf } from '../utils';
import '../imports.css';

/**
 * One import: what it created, with links to those records, every row's
 * outcome, and the revert control (or why it cannot be reverted).
 */
export function ImportDetail() {
  const { locale, t } = useLocale();
  const ti = t.portal.imports;
  const tr = ti.result;
  const params = useParams<{ id: string }>();
  const importId = Number(params.id);
  const location = useLocation();
  const justImported = Boolean((location.state as { justImported?: boolean } | null)?.justImported);

  const [loadKey, setLoadKey] = useState<number>(0);
  const [loadedKey, setLoadedKey] = useState<number>(-1);
  const [record, setRecord] = useState<ImportRecord | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The API refused: signed in, but not allowed
  const [forbidden, setForbidden] = useState<boolean>(false);
  const [confirming, setConfirming] = useState<boolean>(false);
  const [reverting, setReverting] = useState<boolean>(false);
  const [revertError, setRevertError] = useState<ParsedApiError | null>(null);
  const [revertBlockers, setRevertBlockers] = useState<RevertBlocker[] | null>(null);
  const [revertedNotice, setRevertedNotice] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    getImport(importId)
      .then((next) => {
        if (active) {
          setRecord(next);
          setLoadError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setForbidden(isForbiddenError(err));
          setLoadError(apiError(err, tr.loadFailed).message);
        }
      })
      .finally(() => {
        if (active) {
          setLoadedKey(loadKey);
        }
      });
    return () => {
      active = false;
    };
  }, [importId, loadKey, tr.loadFailed]);

  // The history's revert link lands on the revert panel
  const hasRecord = record !== null;
  useEffect(() => {
    if (hasRecord && location.hash === '#revert') {
      document.getElementById('revert')?.scrollIntoView({ block: 'start' });
    }
  }, [hasRecord, location.hash]);

  const handleRevert = async () => {
    setReverting(true);
    setRevertError(null);
    try {
      await revertImport(importId);
      setConfirming(false);
      setRevertedNotice(true);
      setRevertBlockers(null);
      setLoadKey((key) => key + 1);
    } catch (err: unknown) {
      setConfirming(false);
      setRevertError(apiError(err, tr.revertFailed));
      setRevertBlockers(rejectionOf(err).blockers ?? null);
    } finally {
      setReverting(false);
    }
  };

  const header = (
    <PageHeader
      title={interpolate(tr.title, { id: formatNumber(importId, locale) })}
      subtitle={
        record
          ? interpolate(tr.file, { name: record.filename, month: formatMonth(record.period_month, locale) })
          : undefined
      }
      actions={
        <Link to="/imports" className="portal-import-back">
          <ArrowRight size={16} strokeWidth={1.75} className="portal-import-back__icon" aria-hidden="true" />
          {ti.backToHistory}
        </Link>
      }
    />
  );

  if (forbidden) {
    return <AccessDenied />;
  }

  if (!record) {
    return (
      <div className="portal-import-screen">
        {header}
        {loadedKey !== loadKey ? (
          <div className="portal-import-loading">
            <Spinner />
          </div>
        ) : (
          <Card className="portal-import-error" role="alert">
            <AlertTriangle size={24} strokeWidth={1.75} aria-hidden="true" />
            <p>{loadError ?? tr.loadFailed}</p>
            <Button variant="secondary" icon={<RefreshCw size={16} strokeWidth={1.75} />} onClick={() => setLoadKey((key) => key + 1)}>
              {t.portal.settings.retry}
            </Button>
          </Card>
        )}
      </div>
    );
  }

  const ids = record.created_ids;
  const reverted = record.status === 'reverted';
  const blockers = revertBlockers ?? record.revert_blockers ?? [];
  const createdCounts = { customers: ids.customers.length, devices: ids.devices.length, contracts: ids.contracts.length };
  const notImported = (record.summary.rows_total ?? 0) - (record.summary.rows_importable ?? 0);

  const createdCards = [
    { key: 'customers', label: tr.customers, count: ids.customers.length, to: `/customers?import=${record.id}`, icon: <Building2 size={20} strokeWidth={1.75} /> },
    { key: 'devices', label: tr.devices, count: ids.devices.length, to: `/devices?import=${record.id}`, icon: <Cpu size={20} strokeWidth={1.75} /> },
    { key: 'contracts', label: tr.contracts, count: ids.contracts.length, to: `/contracts?import=${record.id}`, icon: <FileText size={20} strokeWidth={1.75} /> },
  ];

  return (
    <div className="portal-import-screen">
      {header}
      {justImported ? <StepIndicator current="result" /> : null}

      {justImported && !reverted ? (
        <div className="portal-alert portal-alert--success" role="status">
          <CheckCircle2 size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{tr.justImported}</span>
        </div>
      ) : null}
      {revertedNotice ? (
        <div className="portal-alert portal-alert--success" role="status">
          <CheckCircle2 size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{tr.reverted}</span>
        </div>
      ) : null}

      <Card className="portal-import-created">
        <div className="portal-import-created__head">
          <h2 className="portal-import-section-title">{tr.created}</h2>
          <p className="portal-import-hint">
            {interpolate(tr.by, {
              name: record.uploaded_by.name ?? '—',
              date: formatDateTime(record.created_at, locale),
            })}
          </p>
        </div>
        <div className="portal-import-created__grid">
          {createdCards.map((card) => (
            <div key={card.key} className={`portal-import-created__card ${card.count === 0 || reverted ? 'portal-import-created__card--muted' : ''}`.trim()}>
              <span className="portal-import-created__icon" aria-hidden="true">
                {card.icon}
              </span>
              <span className="portal-import-created__count">{formatNumber(card.count, locale)}</span>
              <span className="portal-import-created__label">{card.label}</span>
              {card.count > 0 && !reverted ? (
                <Link to={card.to} className="portal-import-created__link">
                  {tr.viewList}
                </Link>
              ) : (
                <span className="portal-import-hint">{card.count === 0 ? tr.nothingCreated : ' '}</span>
              )}
            </div>
          ))}
        </div>
        {(record.summary.visits_created ?? 0) > 0 ? (
          <p className="portal-import-visits__plan">
            {interpolate(selectPlural(ti.preview.visits.created, record.summary.visits_created ?? 0, locale), {
              engineer: record.summary.visits_engineer?.name ?? '—',
            })}
          </p>
        ) : null}
        {notImported > 0 ? (
          <p className="portal-import-hint">
            {tr.skippedRows}: {formatNumber(notImported, locale)}
          </p>
        ) : null}
      </Card>

      <Card className="portal-import-revert" id="revert">
        <h2 className="portal-import-section-title">{tr.revertTitle}</h2>
        {reverted ? (
          <p className="portal-import-hint">
            {interpolate(tr.revertedBy, {
              name: record.reverted_by?.name ?? '—',
              date: formatDateTime(record.reverted_at, locale),
            })}
          </p>
        ) : (
          <>
            <p className="portal-import-hint">{tr.revertNote}</p>
            {blockers.length > 0 ? (
              <div className="portal-import-blockers" role="alert">
                <p className="portal-import-blockers__title">
                  <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
                  {tr.blockedTitle}
                </p>
                <ul>
                  {blockers.map((blocker) => (
                    <li key={`${blocker.reason}-${blocker.entity}-${blocker.id}`}>
                      {blocker.import ? (
                        <Link to={`/imports/${blocker.import.id}`}>{blocker.message}</Link>
                      ) : (
                        blocker.message
                      )}
                    </li>
                  ))}
                </ul>
                <p className="portal-import-hint">{tr.blockedHint}</p>
              </div>
            ) : revertError ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>{revertError.message}</span>
              </div>
            ) : null}
            <div>
              <Button
                type="button"
                variant="secondary"
                icon={<Undo2 size={18} strokeWidth={1.75} />}
                onClick={() => setConfirming(true)}
                disabled={blockers.length > 0 || reverting}
              >
                {tr.revert}
              </Button>
            </div>
          </>
        )}
      </Card>

      {record.rows ? (
        <Card className="portal-import-rows-card">
          <h2 className="portal-import-section-title">{tr.rowsTitle}</h2>
          <RowsTable rows={record.rows} />
        </Card>
      ) : null}

      <ConfirmDialog
        tone="danger"
        open={confirming}
        title={tr.confirmTitle}
        message={
          createdCounts.customers + createdCounts.devices + createdCounts.contracts > 0
            ? interpolate(tr.confirmMessage, { items: createdItems(createdCounts, ti.preview, locale, ti.listSeparator) })
            : tr.confirmNothing
        }
        confirmLabel={tr.revert}
        loading={reverting}
        onConfirm={() => void handleRevert()}
        onClose={() => setConfirming(false)}
      />
    </div>
  );
}

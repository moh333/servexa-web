import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CalendarClock, Info, Loader2, Upload } from 'lucide-react';
import {
  Button,
  Card,
  PageHeader,
  apiError,
  formatTime,
  interpolate,
  selectPlural,
  useLocale,
} from '@servexa/shared';
import { PortalPageBar } from '../../../app/PortalPageBar';
import { useCustomersDropdown } from '../../customers';
import { listEngineers } from '../../visits';
import { analyzeImport, commitImport, previewImport } from '../api/imports.api';
import { RowsTable } from '../components/RowsTable';
import { StepIndicator } from '../components/StepIndicator';
import { SummaryBar } from '../components/SummaryBar';
import { UploadStep } from '../components/UploadStep';
import type { ImportAnalysis, ImportRejection, RowOverride, VisitsChoice } from '../types';
import { currentMonth, formatMonth, importStatement, rejectionOf } from '../utils';
import '../imports.css';

/**
 * Upload a sheet, review exactly what it would do, resolve conflicts, then
 * import. Nothing is written until the import button is pressed.
 */
export function ImportWizard() {
  const { locale, t } = useLocale();
  const ti = t.portal.imports;
  const tp = ti.preview;
  const navigate = useNavigate();
  const { customers } = useCustomersDropdown();

  const [month, setMonth] = useState<string>(() => currentMonth());
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [rejection, setRejection] = useState<ImportRejection>({});

  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [overrides, setOverrides] = useState<Map<number, RowOverride>>(() => new Map());
  const [updating, setUpdating] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [committing, setCommitting] = useState<boolean>(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const previewRequest = useRef<number>(0);
  // The month's visits: off unless the manager chooses, and for one engineer
  const [visits, setVisits] = useState<VisitsChoice>({ enabled: false, engineer_id: null });
  const [engineers, setEngineers] = useState<Array<{ id: number; name: string }>>([]);
  const [engineersError, setEngineersError] = useState<string | null>(null);
  const hasAnalysis = analysis !== null;

  useEffect(() => {
    if (!hasAnalysis) {
      return;
    }
    let active = true;
    listEngineers()
      .then((options) => {
        if (active) {
          setEngineers(options.map((option) => ({ id: option.id, name: option.name })));
          setEngineersError(null);
        }
      })
      .catch(() => {
        if (active) {
          setEngineersError(tp.visits.engineersFailed);
        }
      });
    return () => {
      active = false;
    };
  }, [hasAnalysis, tp.visits.engineersFailed]);

  const customerOptions = useMemo(
    () => customers.map((customer) => ({ id: customer.id, name: customer.name, code: customer.code })),
    [customers],
  );

  const handleAnalyze = async () => {
    if (!file) {
      return;
    }
    setAnalyzing(true);
    setAnalyzeError(null);
    setRejection({});
    try {
      const result = await analyzeImport(file, month);
      setAnalysis(result);
      setOverrides(new Map());
      setVisits({ enabled: false, engineer_id: null });
      setCommitError(null);
      setPreviewError(null);
    } catch (err: unknown) {
      setAnalyzeError(apiError(err, ti.upload.analyzeFailed).message);
      setRejection(rejectionOf(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleOverride = async (rowNumber: number, override: RowOverride | null) => {
    if (!analysis) {
      return;
    }
    const next = new Map(overrides);
    if (override) {
      next.set(rowNumber, override);
    } else {
      next.delete(rowNumber);
    }
    setOverrides(next);
    await rerunPreview(next, visits);
  };

  const handleVisits = async (next: VisitsChoice) => {
    setVisits(next);
    // Turned on without an engineer yet: nothing to plan until one is chosen
    if (next.enabled && !next.engineer_id) {
      return;
    }
    await rerunPreview(overrides, next);
  };

  const rerunPreview = async (nextOverrides: Map<number, RowOverride>, nextVisits: VisitsChoice) => {
    if (!analysis) {
      return;
    }
    setCommitError(null);

    // Only the latest choice's preview is shown
    previewRequest.current += 1;
    const request = previewRequest.current;
    setUpdating(true);
    try {
      const result = await previewImport(analysis.analysis_id, [...nextOverrides.values()], nextVisits);
      if (request === previewRequest.current) {
        setAnalysis(result);
        setPreviewError(null);
      }
    } catch (err: unknown) {
      if (request === previewRequest.current) {
        setPreviewError(apiError(err, tp.previewFailed).message);
      }
    } finally {
      if (request === previewRequest.current) {
        setUpdating(false);
      }
    }
  };

  const handleCommit = async () => {
    if (!analysis) {
      return;
    }
    setCommitting(true);
    setCommitError(null);
    try {
      const record = await commitImport(analysis.analysis_id, [...overrides.values()], visits);
      navigate(`/imports/${record.id}`, { state: { justImported: true } });
    } catch (err: unknown) {
      setCommitError(apiError(err, tp.commitFailed).message);
      setCommitting(false);
    }
  };

  const startOver = () => {
    setAnalysis(null);
    setOverrides(new Map());
    setFile(null);
    setCommitError(null);
    setPreviewError(null);
  };

  const header = (
    <PageHeader
      title={ti.newImport}
      subtitle={ti.subtitle}
      actions={
        <Link to="/imports" className="portal-import-back">
          <ArrowRight size={16} strokeWidth={1.75} className="portal-import-back__icon" aria-hidden="true" />
          {ti.backToHistory}
        </Link>
      }
    />
  );

  if (!analysis) {
    return (
      <div className="portal-import-screen">
        {header}
        <StepIndicator current="upload" />
        <UploadStep
          month={month}
          onMonthChange={setMonth}
          file={file}
          onFileChange={(next) => {
            setFile(next);
            setAnalyzeError(null);
            setRejection({});
          }}
          analyzing={analyzing}
          error={analyzeError}
          rejection={rejection}
          onAnalyze={() => void handleAnalyze()}
        />
      </div>
    );
  }

  const summary = analysis.summary;
  const counts = { customers: summary.customers_new, devices: summary.devices_new, contracts: summary.contracts_new };
  const excluded = summary.rows_total - summary.rows_importable - summary.rows_conflict;
  const visitsPlan = visits.enabled ? analysis.visits : null;
  const visitsNew = visitsPlan?.new ?? 0;
  const visitsPending = visits.enabled && !visits.engineer_id;
  const canCommit =
    summary.rows_conflict === 0 && (summary.rows_importable > 0 || visitsNew > 0) && !visitsPending && !updating && !committing;
  const visitsLine = visitsPlan
    ? interpolate(selectPlural(tp.visits.planned, visitsPlan.new, locale), {
        engineer: visitsPlan.engineer.name,
        month: formatMonth(visitsPlan.month, locale),
      })
    : null;

  return (
    <div className="portal-import-screen">
      {header}
      <StepIndicator current="preview" />

      <Card className="portal-import-preview-head">
        <div>
          <h2 className="portal-import-section-title">{tp.title}</h2>
          <p className="portal-import-hint" dir="auto">
            {interpolate(tp.file, { name: analysis.filename, month: formatMonth(analysis.period_month, locale) })}
          </p>
          {excluded > 0 ? <p className="portal-import-hint">{selectPlural(tp.excluded, excluded, locale)}</p> : null}
          {summary.devices_without_serial ? (
            <p className="portal-import-confirm__warning">{selectPlural(tp.withoutSerial, summary.devices_without_serial, locale)}</p>
          ) : null}
          <p className="portal-import-hint">{interpolate(tp.expires, { time: formatTime(analysis.expires_at, locale) })}</p>
        </div>
        <SummaryBar summary={summary} />
      </Card>

      {analysis.unknown_columns.length > 0 ? (
        <div className="portal-alert portal-import-notice" role="status">
          <Info size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>
            {tp.unknownColumns}{' '}
            <strong>{analysis.unknown_columns.join(ti.listSeparator)}</strong>
          </span>
        </div>
      ) : null}

      <Card className="portal-import-visits">
        <label className="portal-import-visits__toggle">
          <input
            type="checkbox"
            checked={visits.enabled}
            onChange={(event) => void handleVisits({ ...visits, enabled: event.target.checked })}
            disabled={committing}
          />
          <span>
            <span className="portal-import-visits__title">
              <CalendarClock size={18} strokeWidth={1.75} aria-hidden="true" />
              {tp.visits.toggle}
            </span>
            <span className="portal-import-hint">{tp.visits.hint}</span>
          </span>
        </label>
        {visits.enabled ? (
          <div className="portal-import-visits__body">
            <label className="portal-import-visits__engineer">
              <span>{tp.visits.engineer}</span>
              <select
                value={visits.engineer_id ?? ''}
                onChange={(event) => void handleVisits({ ...visits, engineer_id: Number(event.target.value) || null })}
                disabled={committing}
                aria-invalid={visitsPending}
              >
                <option value="">{tp.visits.chooseEngineer}</option>
                {engineers.map((engineer) => (
                  <option key={engineer.id} value={engineer.id}>
                    {engineer.name}
                  </option>
                ))}
              </select>
            </label>
            {engineersError ? <p className="portal-import-confirm__warning">{engineersError}</p> : null}
            {visitsPlan ? (
              <div className="portal-import-visits__plan" aria-live="polite">
                <p>{visitsLine}</p>
                {visitsPlan.existing > 0 ? (
                  <p className="portal-import-hint">{selectPlural(tp.visits.existing, visitsPlan.existing, locale)}</p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </Card>

      {previewError ? (
        <div className="portal-alert portal-alert--error" role="alert">
          <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{previewError}</span>
        </div>
      ) : null}

      <Card className="portal-import-rows-card" aria-busy={updating}>
        <RowsTable
          rows={analysis.rows}
          resolve={{ overrides, customers: customerOptions, onChange: (row, override) => void handleOverride(row, override), disabled: committing }}
        />
      </Card>

      {/* Pinned under the scroll area, never over the rows */}
      <PortalPageBar label={tp.title}>
        <div className="portal-import-confirm">
          <div className="portal-import-confirm__text" aria-live="polite">
            {updating ? (
              <p className="portal-import-confirm__updating">
                <Loader2 size={16} strokeWidth={2} className="portal-import-spin" aria-hidden="true" />
                {tp.updating}
              </p>
            ) : summary.rows_importable > 0 ? (
              <p className="portal-import-confirm__statement">{importStatement(counts, tp, locale, ti.listSeparator)}</p>
            ) : visitsNew > 0 ? (
              <p className="portal-import-confirm__statement">{tp.visits.onlyVisits}</p>
            ) : (
              <p className="portal-import-confirm__statement">{tp.nothingToImport}</p>
            )}
            {!updating && visitsLine ? <p className="portal-import-hint">{visitsLine}</p> : null}
            {summary.rows_conflict > 0 ? (
              <p className="portal-import-confirm__warning">{selectPlural(tp.unresolved, summary.rows_conflict, locale)}</p>
            ) : null}
            {commitError ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>{commitError}</span>
              </div>
            ) : null}
          </div>
          <div className="portal-import-confirm__actions">
            <Button type="button" variant="secondary" onClick={startOver} disabled={committing}>
              {tp.startOver}
            </Button>
            <Button
              type="button"
              onClick={() => void handleCommit()}
              disabled={!canCommit}
              loading={committing}
              icon={<Upload size={18} strokeWidth={1.75} />}
            >
              {tp.confirm}
            </Button>
          </div>
        </div>
      </PortalPageBar>
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CalendarX,
  CheckCircle2,
  CloudUpload,
  MapPinCheck,
  RefreshCw,
  Save,
  WifiOff,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  DateTimePicker,
  apiError,
  formatDateTime,
  formatNumber,
  formatTime,
  interpolate,
  localDateTimeToIso,
  useAuthContext,
  useForegroundPush,
  useLocale,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import { PushPrompt } from '../../notifications/components/PushPrompt';
import { queueArrival, queueCompletion, retryOutboxItem, type OutboxItem } from '../../../offline/outbox';
import { useQueuedByVisit } from '../../../offline/useOutbox';
import { PhotoSection } from '../components/PhotoSection';
import { RequestCard } from '../components/RequestCard';
import { ReportValue, VisitFacts } from '../components/VisitFacts';
import { VisitStateChip } from '../components/VisitStateChip';
import { useReportDraft } from '../hooks/useReportDraft';
import { useVisitRecord } from '../hooks/useVisitData';
import { scheduleVisits, unscheduleVisit } from '../api/visits.api';
import { isOverdue, withQueued } from '../lib/day';
import type { Visit, VisitReport } from '../types';
import '../visits.css';
import { AppHeader } from '../../../app/AppHeader';
import { SkeletonBody } from '../../../app/RouteSkeleton';

/**
 * The screen an engineer works from. Before arrival: everything needed to
 * get there and know the history, and one action. On site: the report,
 * saved on the phone as it is typed, and one action. Completed: the record.
 */
export function VisitScreen() {
  const { id } = useParams<{ id: string }>();
  const visitId = id ? Number(id) : null;
  const { locale, t } = useLocale();
  const tv = t.field.visit;
  const { user } = useAuthContext();
  const { data: visit, loading, error, savedAt, refresh } = useVisitRecord(visitId);
  // A push about this very visit (no toast: the user is looking at it) shows its latest state
  useForegroundPush((push) => {
    if (push.url === `visits/${visitId}`) {
      refresh();
    }
  });
  const { queued, snapshot } = useQueuedByVisit();

  const mine = snapshot.items.filter((item) => item.visitId === visitId);
  const arrival = mine.find((item) => item.kind === 'arrive');
  const completion = mine.find((item) => item.kind === 'complete');

  const day = visit ? withQueued(visit, queued.get(visit.id)) : null;
  const assignedToMe = visit !== null && user !== null && visit.engineer_id === user.id;

  // The status the screen opened with: completing the visit here is the moment to offer notifications
  const [openedWithStatus, setOpenedWithStatus] = useState<string | null>(null);
  if (day && openedWithStatus === null) {
    setOpenedWithStatus(day.status);
  }
  const justCompleted = assignedToMe && day?.status === 'completed' && openedWithStatus !== null && openedWithStatus !== 'completed';

  return (
    <div className="field-screen">
      <AppHeader title={visit?.customer?.name ?? tv.title} />

      <main className="field-body">
        {visit ? (
          <p className="field-intro__text">
            {visit.scheduled_at ? formatDateTime(visit.scheduled_at, locale) : t.field.state.unscheduled} · {visit.type_label}
          </p>
        ) : null}

        {!visit && loading ? (
          <SkeletonBody kind="detail" />
        ) : !visit || !day ? (
          <div className="field-empty" role="alert">
            <AlertTriangle size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="field-empty__title">{error && !navigator.onLine ? tv.notCached : (error ?? t.errors.visitLoadFailed)}</p>
            <Button variant="secondary" onClick={refresh} icon={<RefreshCw size={16} strokeWidth={1.75} />}>
              {t.dashboard.retry}
            </Button>
          </div>
        ) : (
          <>
            <div className="field-visit-state">
              <VisitStateChip status={day.status} overdue={isOverdue(visit.scheduled_at)} pending={day.pending} />
              {error && savedAt ? (
                <span className="field-offline-copy">
                  <WifiOff size={14} strokeWidth={1.75} aria-hidden="true" />
                  {interpolate(t.field.today.offlineCopy, { time: formatTime(savedAt, locale) })}
                </span>
              ) : null}
            </div>

            {/* Choosing when: his own visit, booked but not started, or still without a date */}
            {assignedToMe && !arrival && (day.status === 'scheduled' || day.status === 'unscheduled') ? (
              <DateActions visit={visit} onChanged={refresh} />
            ) : null}

            {day.status === 'unscheduled' ? (
              <VisitFacts visit={visit} />
            ) : day.status === 'scheduled' ? (
              <BeforeArrival visit={visit} arrival={arrival} canArrive={assignedToMe} />
            ) : day.status === 'in_progress' ? (
              <OnSite
                visit={visit}
                arrivedAt={day.arrivedAt}
                arrival={arrival}
                completion={completion}
                canWork={assignedToMe}
              />
            ) : (
              <Completed visit={visit} completion={completion} />
            )}
          </>
        )}
      </main>

      <PushPrompt trigger={justCompleted} />
      <AppNav active="home" />
    </div>
  );
}

/**
 * Setting, changing or removing the date of his own visit. Online only:
 * the date is agreed with the customer, and a clash must show at once.
 */
function DateActions({ visit, onChanged }: { visit: Visit; onChanged: () => void }) {
  const { locale, t } = useLocale();
  const tr = t.field.reschedule;
  const ta = t.field.awaiting;
  const [open, setOpen] = useState<boolean>(false);
  const [when, setWhen] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const booked = visit.status === 'scheduled';

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!when) {
      setError(ta.whenRequired);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await scheduleVisits([visit.id], localDateTimeToIso(when), 0);
      setOpen(false);
      setDone(tr.done);
      onChanged();
    } catch (err: unknown) {
      setError(apiError(err, navigator.onLine ? undefined : ta.needsConnection).message);
    } finally {
      setBusy(false);
    }
  };

  const unschedule = async () => {
    setBusy(true);
    setError(null);
    try {
      await unscheduleVisit(visit.id);
      setOpen(false);
      setDone(tr.unscheduled);
      onChanged();
    } catch (err: unknown) {
      setError(apiError(err, navigator.onLine ? undefined : ta.needsConnection).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {done ? (
        <p className="field-alert field-alert--success" role="status">
          <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="field-alert__text">{done}</span>
        </p>
      ) : null}
      <Button
        variant="secondary"
        fullWidth
        icon={<CalendarClock size={18} strokeWidth={1.75} />}
        onClick={() => {
          setDone(null);
          setError(null);
          setOpen(true);
        }}
      >
        {booked ? tr.change : ta.schedule}
      </Button>

      <BottomSheet
        open={open}
        title={booked ? tr.title : ta.schedule}
        closeLabel={t.field.visit.back}
        onClose={() => setOpen(false)}
        footer={
          <Button type="submit" form={`date-${visit.id}`} variant="primary" fullWidth loading={busy}>
            {busy ? tr.saving : tr.confirm}
          </Button>
        }
      >
        <form id={`date-${visit.id}`} className="field-schedule-sheet" onSubmit={(event) => void save(event)} noValidate>
          {booked && visit.scheduled_at ? (
            <p className="field-schedule-sheet__plan">{formatDateTime(visit.scheduled_at, locale)}</p>
          ) : null}
          <DateTimePicker
            label={ta.when}
            value={when}
            onChange={setWhen}
            dateLabel={ta.date}
            timeLabel={ta.time}
            error={error ?? undefined}
            required
            disabled={busy}
            minuteStep={15}
          />
          {booked ? (
            <div className="field-schedule-sheet__devices">
              <Button variant="ghost" icon={<CalendarX size={18} strokeWidth={1.75} />} onClick={() => void unschedule()} disabled={busy}>
                {tr.unschedule}
              </Button>
              <p className="field-schedule-sheet__plan">{tr.unscheduleHint}</p>
            </div>
          ) : null}
        </form>
      </BottomSheet>
    </>
  );
}

function RefusedNotice({ text, onRetry, retryLabel }: { text: string; onRetry: () => void; retryLabel: string }) {
  return (
    <div className="field-alert field-alert--error" role="alert">
      <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
      <span className="field-alert__text">{text}</span>
      <button type="button" className="field-alert__action" onClick={onRetry}>
        {retryLabel}
      </button>
    </div>
  );
}

function BeforeArrival({ visit, arrival, canArrive }: { visit: Visit; arrival: OutboxItem | undefined; canArrive: boolean }) {
  const { t } = useLocale();
  const tv = t.field.visit;
  const [busy, setBusy] = useState<boolean>(false);

  return (
    <>
      {arrival?.state === 'rejected' ? (
        <RefusedNotice
          text={interpolate(tv.rejectedArrival, { message: arrival.error ?? '' })}
          retryLabel={tv.resend}
          onRetry={() => void retryOutboxItem(arrival.seq)}
        />
      ) : null}

      <VisitFacts visit={visit} />

      {canArrive && arrival?.state !== 'rejected' ? (
        <div className="field-cta">
          <Button
            variant="primary"
            className="field-cta__button"
            loading={busy}
            icon={<MapPinCheck size={22} strokeWidth={1.75} />}
            onClick={() => {
              setBusy(true);
              void queueArrival(visit.id).finally(() => setBusy(false));
            }}
          >
            {tv.confirmArrival}
          </Button>
        </div>
      ) : null}
    </>
  );
}

function OnSite({
  visit,
  arrivedAt,
  arrival,
  completion,
  canWork,
}: {
  visit: Visit;
  arrivedAt: string | null;
  arrival: OutboxItem | undefined;
  completion: OutboxItem | undefined;
  canWork: boolean;
}) {
  const { locale, t } = useLocale();
  const tv = t.field.visit;
  const tf = t.visits.fields;
  const { report, setField, ready, savedAt } = useReportDraft(visit);
  const [findingsError, setFindingsError] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  // A repair stays open unless the engineer says the fault is resolved; other jobs close
  const closesByDefault = visit.type !== 'repair';
  const [closeRequest, setCloseRequest] = useState<boolean>(closesByDefault);
  const requestOpen = visit.request?.status === 'open';

  const handleFinish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!report.findings.trim()) {
      setFindingsError(tv.findingsRequired);
      document.getElementById('field-findings')?.focus();
      return;
    }
    setFindingsError(null);
    setBusy(true);
    try {
      if (completion?.state === 'rejected') {
        // Resend with the report as corrected
        await retryOutboxItem(completion.seq, report);
      } else {
        await queueCompletion(visit.id, report, requestOpen ? closeRequest : undefined);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {arrivedAt ? (
        <p className="field-arrived">
          <MapPinCheck size={18} strokeWidth={1.75} aria-hidden="true" />
          {interpolate(tv.arrivedAt, { time: formatTime(arrivedAt, locale) })}
        </p>
      ) : null}
      {arrival?.state === 'pending' ? (
        <div className="field-alert field-alert--pending" role="status">
          <CloudUpload size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="field-alert__text">{tv.pendingArrival}</span>
        </div>
      ) : null}
      {completion?.state === 'rejected' ? (
        <div className="field-alert field-alert--error" role="alert">
          <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="field-alert__text">{interpolate(tv.rejectedReport, { message: completion.error ?? '' })}</span>
        </div>
      ) : null}

      {canWork ? <RequestCard visit={visit} /> : null}

      {canWork ? (
        <form className="field-card field-report" onSubmit={(event) => void handleFinish(event)} noValidate>
          <h2 className="field-card__title">{tv.report}</h2>
          <label className="field-input">
            <span className="field-input__label">
              {tf.findings} <span aria-hidden="true">*</span>
            </span>
            <textarea
              id="field-findings"
              rows={4}
              value={report.findings}
              placeholder={tf.findingsPlaceholder}
              disabled={!ready}
              required
              aria-invalid={findingsError ? true : undefined}
              onChange={(event) => {
                setField('findings', event.target.value);
                if (findingsError && event.target.value.trim()) {
                  setFindingsError(null);
                }
              }}
              dir="auto"
            />
            {findingsError ? <span className="field-input__error">{findingsError}</span> : null}
          </label>
          <label className="field-input">
            <span className="field-input__label">{tf.actionsTaken}</span>
            <textarea
              rows={3}
              value={report.actions_taken}
              placeholder={tf.actionsTakenPlaceholder}
              disabled={!ready}
              onChange={(event) => setField('actions_taken', event.target.value)}
              dir="auto"
            />
          </label>
          <label className="field-input">
            <span className="field-input__label">{tf.partsUsed}</span>
            <textarea
              rows={2}
              value={report.parts_used}
              placeholder={tf.partsUsedPlaceholder}
              disabled={!ready}
              onChange={(event) => setField('parts_used', event.target.value)}
              dir="auto"
            />
          </label>
          <label className="field-input">
            <span className="field-input__label">{tf.customerSignature}</span>
            <input
              type="text"
              value={report.customer_signature}
              placeholder={tf.customerSignaturePlaceholder}
              disabled={!ready}
              maxLength={255}
              onChange={(event) => setField('customer_signature', event.target.value)}
              dir="auto"
            />
          </label>
          {savedAt ? (
            <p className="field-draft-saved">
              <Save size={14} strokeWidth={1.75} aria-hidden="true" />
              {tv.draftSaved}
            </p>
          ) : null}

          <PhotoSection visitId={visit.id} editable />

          {requestOpen ? (
            <fieldset className="field-close-request" disabled={!ready}>
              <legend className="field-input__label">{t.serviceRequests.close.label}</legend>
              <label className="field-request-choice__option">
                <input type="radio" name="close-request" checked={closeRequest} onChange={() => setCloseRequest(true)} />
                <span>{closesByDefault ? t.serviceRequests.close.label : t.serviceRequests.close.resolved}</span>
              </label>
              <label className="field-request-choice__option">
                <input type="radio" name="close-request" checked={!closeRequest} onChange={() => setCloseRequest(false)} />
                <span>{t.serviceRequests.close.keepOpen}</span>
              </label>
              <p className="field-request-choice__meta">
                {closesByDefault ? t.serviceRequests.close.defaultClose : t.serviceRequests.close.repairHint}
              </p>
            </fieldset>
          ) : null}

          <div className="field-cta">
            <Button
              type="submit"
              variant="primary"
              className="field-cta__button"
              loading={busy}
              disabled={!ready}
              icon={<CheckCircle2 size={22} strokeWidth={1.75} />}
            >
              {completion?.state === 'rejected' ? tv.resend : tv.finish}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <VisitFacts visit={visit} />
          <PhotoSection visitId={visit.id} editable={false} />
        </>
      )}
    </>
  );
}

function Completed({ visit, completion }: { visit: Visit; completion: OutboxItem | undefined }) {
  const { locale, t } = useLocale();
  const tv = t.field.visit;
  const tf = t.visits.fields;
  const waiting = completion?.state === 'pending';
  // Until the server has it, the record is the report as sent from the phone
  const report: VisitReport | null = waiting && completion?.report ? completion.report : null;
  const value = (field: keyof VisitReport) => (report ? report[field] : visit[field]);
  const completedAt = waiting ? completion?.completedAt ?? null : visit.completed_at;

  return (
    <>
      {waiting ? (
        <div className="field-alert field-alert--pending" role="status">
          <CloudUpload size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="field-alert__text">{tv.pendingReport}</span>
        </div>
      ) : null}

      <section className="field-card" aria-label={tv.report}>
        <h2 className="field-card__title">{tv.report}</h2>
        {completedAt ? (
          <p className="field-muted">
            {interpolate(tv.completedAt, { time: formatTime(completedAt, locale) })}
            {!waiting && visit.duration_minutes != null
              ? ` · ${interpolate(tv.duration, { minutes: formatNumber(visit.duration_minutes, locale) })}`
              : ''}
          </p>
        ) : null}
        <ReportValue label={tf.findings} value={value('findings')} />
        <ReportValue label={tf.actionsTaken} value={value('actions_taken')} />
        <ReportValue label={tf.partsUsed} value={value('parts_used')} />
        <ReportValue label={tf.customerSignature} value={value('customer_signature')} />
      </section>

      <PhotoSection visitId={visit.id} editable={false} />
      <VisitFacts visit={visit} />
    </>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CalendarPlus } from 'lucide-react';
import {
  Button,
  DateTimePicker,
  apiError,
  describeReference as describeParts,
  formatDate,
  formatNumber,
  interpolate,
  localDateTimeToIso,
  normaliseReference,
  useAuthContext,
  useDebounce,
  useLocale,
  useRole,
  type ParsedApiError,
  type ReferenceDescription,
} from '@servexa/shared';
import { AppNav } from '../../../app/AppNav';
import {
  createVisit,
  describeReference,
  listEngineerOptions,
  listOpenRequests,
  type EngineerOption,
} from '../api/visits.api';
import type { OpenServiceRequest } from '../types';
import '../visits.css';
import { AppHeader } from '../../../app/AppHeader';

/**
 * Scheduling a visit on a device: there only for users whose role holds
 * schedule_visits (a senior engineer, say). Without it the screen and the
 * button that leads here do not exist.
 */
export function ScheduleVisit() {
  const { can } = useRole();
  const { id } = useParams<{ id: string }>();
  const deviceId = Number(id);

  if (!can('schedule_visits') || !deviceId) {
    return <Navigate to={deviceId ? `/devices/${deviceId}` : '/devices'} replace />;
  }
  return <ScheduleVisitForm deviceId={deviceId} />;
}

function ScheduleVisitForm({ deviceId }: { deviceId: number }) {
  const { t } = useLocale();
  const ts = t.field.schedule;
  const navigate = useNavigate();
  const { user } = useAuthContext();

  const [engineers, setEngineers] = useState<EngineerOption[]>(() => (user ? [{ id: user.id, name: user.name }] : []));
  const [engineerId, setEngineerId] = useState<number | null>(user?.id ?? null);
  const [openRequests, setOpenRequests] = useState<OpenServiceRequest[] | null>(null);
  // null: not answered yet, so the first open request is the suggestion
  const [followUpId, setFollowUpId] = useState<number | 'new' | null>(null);
  const [reference, setReference] = useState<string>('');
  const [when, setWhen] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [whenError, setWhenError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listEngineerOptions()
      .then((options) => {
        if (active && options.length > 0) {
          setEngineers(options);
          setEngineerId((current) => (current && options.some((option) => option.id === current) ? current : options[0].id));
        }
      })
      .catch(() => {
        // Assigning to oneself still works
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    listOpenRequests(deviceId)
      .then((requests) => {
        if (active) {
          setOpenRequests(requests);
        }
      })
      .catch(() => {
        if (active) {
          setOpenRequests([]);
        }
      });
    return () => {
      active = false;
    };
  }, [deviceId]);

  const chosenRequestId =
    followUpId === 'new' ? null : (followUpId ?? openRequests?.[0]?.id ?? null);
  const fieldError = (key: string) => error?.errors?.[key]?.join(' ');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!when) {
      setWhenError(ts.when);
      return;
    }
    setWhenError(null);
    setSaving(true);
    setError(null);
    try {
      const base = {
        device_id: deviceId,
        engineer_id: engineerId ?? user?.id ?? 0,
        title: title.trim() ? title.trim() : null,
        notes: notes.trim() ? notes.trim() : null,
        scheduled_at: localDateTimeToIso(when),
      };
      const visit = await createVisit(
        chosenRequestId !== null ? { ...base, request_id: chosenRequestId } : { ...base, reference: reference.trim() },
      );
      navigate(`/visits/${visit.id}`, { replace: true });
    } catch (err: unknown) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="field-screen">
      <AppHeader title={ts.title} />

      <main className="field-body">
        <form className="field-card field-report" onSubmit={(event) => void handleSubmit(event)} noValidate>
          {error && Object.keys(error.errors ?? {}).length === 0 ? (
            <div className="field-alert field-alert--error" role="alert">
              <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="field-alert__text">{error.message}</span>
            </div>
          ) : null}

          <label className="field-input">
            <span className="field-input__label">{ts.engineer}</span>
            <select value={engineerId ?? ''} onChange={(event) => setEngineerId(Number(event.target.value))} disabled={saving}>
              {engineers.map((engineer) => (
                <option key={engineer.id} value={engineer.id}>
                  {engineer.name}
                </option>
              ))}
            </select>
            {fieldError('engineer_id') ? <span className="field-input__error">{fieldError('engineer_id')}</span> : null}
          </label>

          {openRequests && openRequests.length > 0 ? (
            <OpenRequestQuestion
              requests={openRequests}
              chosenId={chosenRequestId}
              onChoose={setFollowUpId}
              disabled={saving}
            />
          ) : null}

          {openRequests !== null && chosenRequestId === null ? (
            <ReferenceInput
              value={reference}
              onChange={setReference}
              deviceId={deviceId}
              disabled={saving}
              error={fieldError('reference')}
            />
          ) : null}
          {chosenRequestId !== null && fieldError('request_id') ? (
            <span className="field-input__error">{fieldError('request_id')}</span>
          ) : null}

          <DateTimePicker
            label={ts.scheduledAt}
            value={when}
            onChange={setWhen}
            dateLabel={ts.date}
            timeLabel={ts.time}
            error={whenError ?? fieldError('scheduled_at')}
            required
            disabled={saving}
            minuteStep={15}
          />

          <label className="field-input">
            <span className="field-input__label">{ts.visitTitle}</span>
            <input type="text" value={title} maxLength={255} onChange={(event) => setTitle(event.target.value)} disabled={saving} dir="auto" />
          </label>

          <label className="field-input">
            <span className="field-input__label">{ts.notes}</span>
            <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} disabled={saving} dir="auto" />
          </label>

          <div className="field-cta">
            <Button type="submit" variant="primary" className="field-cta__button" loading={saving} icon={<CalendarPlus size={20} strokeWidth={1.75} />}>
              {saving ? ts.saving : ts.save}
            </Button>
          </div>
        </form>
      </main>

      <AppNav active="devices" />
    </div>
  );
}

/** Asked when the device has an open request: follow it up, or open a new one. */
function OpenRequestQuestion({
  requests,
  chosenId,
  onChoose,
  disabled,
}: {
  requests: readonly OpenServiceRequest[];
  chosenId: number | null;
  onChoose: (id: number | 'new') => void;
  disabled: boolean;
}) {
  const { locale, t } = useLocale();
  const ts = t.serviceRequests;
  const tp = ts.openPrompt;
  const name = (request: OpenServiceRequest) => request.reference ?? ts.withoutReference;
  const first = requests[0];
  const chosen = requests.find((request) => request.id === chosenId);

  return (
    <fieldset className="field-request-choice" disabled={disabled}>
      <legend className="field-input__label">
        {requests.length === 1
          ? interpolate(tp.single, { reference: name(first) })
          : interpolate(tp.multiple, { n: formatNumber(requests.length, locale) })}
      </legend>
      {requests.map((request) => (
        <label key={request.id} className="field-request-choice__option">
          <input type="radio" name="request" checked={chosenId === request.id} onChange={() => onChoose(request.id)} />
          <span>
            {requests.length === 1 ? (
              tp.followUp
            ) : (
              <>
                <bdi dir="ltr">{name(request)}</bdi>
                <span className="field-request-choice__meta">
                  {interpolate(tp.row, {
                    type: request.type_label,
                    date: formatDate(request.opened_on, locale),
                    n: formatNumber(request.visits_count, locale),
                  })}
                </span>
              </>
            )}
          </span>
        </label>
      ))}
      <label className="field-request-choice__option">
        <input type="radio" name="request" checked={chosenId === null} onChange={() => onChoose('new')} />
        <span>{tp.newRequest}</span>
      </label>
      {chosen ? (
        <p className="field-request-choice__meta">
          {interpolate(tp.nextVisit, { n: formatNumber(chosen.visits_count + 1, locale), reference: name(chosen) })}
        </p>
      ) : null}
    </fieldset>
  );
}

/** The request number, typed in full, read beneath the field as it is typed. */
function ReferenceInput({
  value,
  onChange,
  deviceId,
  disabled,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  deviceId: number;
  disabled: boolean;
  error?: string;
}) {
  const { locale, t } = useLocale();
  const ts = t.serviceRequests;
  const normalised = normaliseReference(value);
  const debounced = useDebounce(normalised, 300);
  const [described, setDescribed] = useState<ReferenceDescription | null>(null);

  useEffect(() => {
    if (debounced === '') {
      return;
    }
    const controller = new AbortController();
    describeReference(debounced, deviceId, controller.signal)
      .then(setDescribed)
      .catch(() => {
        // Offline or aborted: the server checks again on save
      });
    return () => controller.abort();
  }, [debounced, deviceId]);

  const current = described && described.reference === normalised ? described : null;
  const problem = current?.problems[0];
  const message = error ?? (problem ? ts.problems[problem] : undefined);

  return (
    <label className="field-input">
      <span className="field-input__label">{ts.reference}</span>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={ts.referencePlaceholder}
        maxLength={20}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        dir="ltr"
        disabled={disabled}
        required
      />
      <span aria-live="polite">
        {normalised === '' ? <span className="field-input__hint">{ts.referenceHelper}</span> : null}
        {current?.parts ? (
          <span className="field-input__hint">
            {describeParts(current.parts, ts.decoded, (n) => formatNumber(n, locale))}
          </span>
        ) : null}
        {current && current.problems.length === 0
          ? current.warnings.map((warning) => (
              <span key={warning.code} className="field-input__warning" role="status">
                {warning.message}
              </span>
            ))
          : null}
      </span>
      {message ? <span className="field-input__error">{message}</span> : null}
    </label>
  );
}

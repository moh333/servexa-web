import { useId, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  Button,
  DateTimePicker,
  Input,
  Select,
  isoToLocalDateTime,
  localDateTimeToIso,
  useLocale,
  type ParsedApiError,
  serialText,
} from '@servexa/shared';
import { useCustomerDevices } from '../hooks/useCustomerDevices';
import { useOpenRequests } from '../hooks/useOpenRequests';
import type { EngineerOption, NewVisitPayload, Visit, VisitPayload } from '../types';
import { fieldErrorFrom } from '../utils';
import { FormErrorAlert } from './FormErrorAlert';
import { OpenRequestChoice, type RequestChoice } from './OpenRequestChoice';
import { ReferenceField } from './ReferenceField';

const KNOWN_FIELDS = new Set([
  'device_id',
  'engineer_id',
  'reference',
  'request_id',
  'scheduled_at',
  'title',
  'notes',
]);

interface CustomerOption {
  id: number;
  name: string;
}

export interface VisitFormModalProps {
  open: boolean;
  initialVisit: Visit | null;
  customers: readonly CustomerOption[];
  engineers: readonly EngineerOption[];
  saving: boolean;
  apiError: ParsedApiError | null;
  /** A new visit carries its request (request_id) or a typed reference; an edit neither. */
  onSubmit: (payload: VisitPayload | NewVisitPayload) => Promise<void>;
  onClose: () => void;
}

export function VisitFormModal({
  open,
  initialVisit,
  customers,
  engineers,
  saving,
  apiError,
  onSubmit,
  onClose,
}: VisitFormModalProps) {
  const { t } = useLocale();
  const tv = t.portal.visits;
  const titleId = useId();
  const isEdit = initialVisit !== null;

  const [customerId, setCustomerId] = useState<number | ''>(
    initialVisit?.customer?.id ?? '',
  );
  const [deviceId, setDeviceId] = useState<number | ''>(
    initialVisit?.device_id ?? '',
  );
  const [engineerId, setEngineerId] = useState<number | ''>(
    initialVisit?.engineer_id ?? '',
  );
  const [reference, setReference] = useState<string>('');
  // Null until the user answers; the first open request is the suggestion
  const [choice, setChoice] = useState<RequestChoice | null>(null);
  const [scheduledAt, setScheduledAt] = useState<string>(
    isoToLocalDateTime(initialVisit?.scheduled_at),
  );
  const [title, setTitle] = useState<string>(initialVisit?.title ?? '');
  const [notes, setNotes] = useState<string>(initialVisit?.notes ?? '');

  const { devices, loading: devicesLoading } = useCustomerDevices(customerId);
  const { requests: openRequests, loading: requestsLoading } = useOpenRequests(
    isEdit ? '' : deviceId,
  );

  if (!open) {
    return null;
  }

  const fieldError = (key: string) => fieldErrorFrom(apiError, key);

  // The engineer list holds active engineers; keep a current assignee selectable.
  const engineerOptions =
    initialVisit &&
    !engineers.some((e) => e.id === initialVisit.engineer_id)
      ? [
          ...engineers,
          {
            id: initialVisit.engineer_id,
            name: initialVisit.engineer_name ?? `#${initialVisit.engineer_id}`,
          },
        ]
      : engineers;

  const firstOpen = openRequests[0];
  const effectiveChoice: RequestChoice =
    choice ?? (firstOpen ? { kind: 'follow_up', requestId: firstOpen.id } : { kind: 'new' });
  const followUpId =
    effectiveChoice.kind === 'follow_up' &&
    openRequests.some((request) => request.id === effectiveChoice.requestId)
      ? effectiveChoice.requestId
      : null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const base: VisitPayload = {
      device_id: Number(deviceId),
      engineer_id: Number(engineerId),
      scheduled_at: scheduledAt ? localDateTimeToIso(scheduledAt) : '',
      title: title.trim() ? title.trim() : null,
      notes: notes.trim() ? notes.trim() : null,
    };
    if (isEdit) {
      await onSubmit(base);
    } else if (followUpId !== null) {
      await onSubmit({ ...base, request_id: followUpId });
    } else {
      await onSubmit({ ...base, reference: reference.trim() });
    }
  };

  return (
    <div
      className="portal-modal-backdrop"
      onClick={() => {
        if (!saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="portal-modal portal-modal--lg"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="portal-modal__header">
          <h2 id={titleId} className="portal-modal__title">
            {isEdit ? tv.editVisit : tv.addVisit}
          </h2>
          <Button
            variant="ghost"
            size="md"
            iconOnly
            icon={<X size={18} strokeWidth={1.75} aria-hidden="true" />}
            disabled={saving}
            onClick={onClose}
            aria-label={t.controls.closeSheet}
          />
        </header>

        <form onSubmit={handleSubmit} noValidate className="portal-modal__form">
          <div className="portal-modal__body">
            <FormErrorAlert apiError={apiError} knownFields={KNOWN_FIELDS} />

            <div className="portal-modal-grid">
              <Select
                label={tv.fields.customer}
                value={customerId === '' ? '' : String(customerId)}
                onChange={(e) => {
                  setCustomerId(e.target.value ? Number(e.target.value) : '');
                  setDeviceId('');
                  setChoice(null);
                }}
                disabled={saving || isEdit}
                required
              >
                <option value="">{tv.fields.selectCustomer}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>

              <Select
                label={tv.fields.device}
                value={deviceId === '' ? '' : String(deviceId)}
                onChange={(e) => {
                  setDeviceId(e.target.value ? Number(e.target.value) : '');
                  setChoice(null);
                }}
                disabled={saving || customerId === '' || devicesLoading || isEdit}
                error={fieldError('device_id')}
                helperText={
                  customerId === ''
                    ? tv.fields.selectCustomerFirst
                    : devicesLoading
                      ? tv.fields.loadingDevices
                      : devices.length === 0
                        ? tv.fields.noCustomerDevices
                        : undefined
                }
                required
              >
                <option value="">{tv.fields.selectDevice}</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {`${d.name} — ${serialText(d.serial_number, t)}`}
                  </option>
                ))}
                {initialVisit?.device &&
                !devices.some((d) => d.id === initialVisit.device_id) &&
                customerId === initialVisit.customer?.id ? (
                  <option value={initialVisit.device_id}>
                    {`${initialVisit.device.name} — ${serialText(initialVisit.device.serial_number, t)}`}
                  </option>
                ) : null}
              </Select>

              <Select
                label={tv.fields.engineer}
                value={engineerId === '' ? '' : String(engineerId)}
                onChange={(e) =>
                  setEngineerId(e.target.value ? Number(e.target.value) : '')
                }
                disabled={saving}
                error={fieldError('engineer_id')}
                required
              >
                <option value="">{tv.fields.selectEngineer}</option>
                {engineerOptions.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </Select>

              <DateTimePicker
                label={tv.fields.scheduledAt}
                dateLabel={tv.fields.date}
                timeLabel={tv.fields.time}
                value={scheduledAt}
                onChange={setScheduledAt}
                disabled={saving}
                error={fieldError('scheduled_at')}
                required
              />

              <Input
                label={tv.fields.title}
                placeholder={tv.fields.titlePlaceholder}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={saving}
                error={fieldError('title')}
                maxLength={255}
              />
            </div>

            {isEdit && initialVisit ? (
              <p className="portal-visit-form__request-line">
                <span>{t.serviceRequests.reference}: </span>
                <bdi dir="ltr" className="portal-visit-ref">
                  {initialVisit.reference ?? t.serviceRequests.noReference}
                </bdi>
                <span className="portal-muted-text"> · {initialVisit.type_label}</span>
              </p>
            ) : deviceId !== '' && !requestsLoading ? (
              <div className="portal-visit-form__request">
                <OpenRequestChoice
                  requests={openRequests}
                  choice={effectiveChoice}
                  onChange={setChoice}
                  disabled={saving}
                />
                {followUpId === null ? (
                  <ReferenceField
                    value={reference}
                    onChange={setReference}
                    deviceId={deviceId}
                    disabled={saving}
                    error={fieldError('reference')}
                  />
                ) : fieldError('request_id') ? (
                  <p className="ui-field__error" role="alert">
                    {fieldError('request_id')}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="portal-textarea-field">
              <label className="ui-field__label" htmlFor={`${titleId}-notes`}>
                <span>{tv.fields.notes}</span>
              </label>
              <textarea
                id={`${titleId}-notes`}
                className="portal-textarea"
                rows={3}
                placeholder={tv.fields.notesPlaceholder}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={saving}
              />
              {fieldError('notes') ? (
                <p className="ui-field__error" role="alert">
                  {fieldError('notes')}
                </p>
              ) : null}
            </div>
          </div>

          <footer className="portal-modal__footer">
            <Button
              size="lg"
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={onClose}
            >
              {t.portal.common.cancel}
            </Button>
            <Button size="lg" type="submit" variant="primary" loading={saving}>
              {saving ? tv.actions.saving : tv.actions.save}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}

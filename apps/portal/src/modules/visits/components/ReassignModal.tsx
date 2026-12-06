import { useId, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  Button,
  DateTimePicker,
  Select,
  isoToLocalDateTime,
  localDateTimeToIso,
  useLocale,
  type ParsedApiError,
} from '@servexa/shared';
import type { EngineerOption, Visit } from '../types';
import { fieldErrorFrom } from '../utils';
import { FormErrorAlert } from './FormErrorAlert';

const KNOWN_FIELDS = new Set(['engineer_id', 'scheduled_at']);

export interface ReassignModalProps {
  visit: Visit | null;
  engineers: readonly EngineerOption[];
  saving: boolean;
  apiError: ParsedApiError | null;
  onSubmit: (payload: { engineer_id: number; scheduled_at: string }) => Promise<void>;
  onClose: () => void;
}

/** Hand a visit to another engineer, optionally moving its time. */
export function ReassignModal({
  visit,
  engineers,
  saving,
  apiError,
  onSubmit,
  onClose,
}: ReassignModalProps) {
  const { t } = useLocale();
  const tv = t.portal.visits;
  const titleId = useId();
  const [engineerId, setEngineerId] = useState<number | ''>(
    visit?.engineer_id ?? '',
  );
  const [scheduledAt, setScheduledAt] = useState<string>(
    isoToLocalDateTime(visit?.scheduled_at),
  );

  if (!visit) {
    return null;
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await onSubmit({
      engineer_id: Number(engineerId),
      scheduled_at: scheduledAt ? localDateTimeToIso(scheduledAt) : '',
    });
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
        className="portal-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="portal-modal__header">
          <h2 id={titleId} className="portal-modal__title">
            {tv.actions.reassignTitle}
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
            <div className="portal-form-stack">
              <Select
                label={tv.fields.engineer}
                value={engineerId === '' ? '' : String(engineerId)}
                onChange={(e) =>
                  setEngineerId(e.target.value ? Number(e.target.value) : '')
                }
                disabled={saving}
                error={fieldErrorFrom(apiError, 'engineer_id')}
                required
              >
                <option value="">{tv.fields.selectEngineer}</option>
                {engineers.map((e) => (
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
                error={fieldErrorFrom(apiError, 'scheduled_at')}
                required
              />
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
              {saving ? tv.actions.saving : tv.actions.reassignSave}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}

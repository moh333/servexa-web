import { useId, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Cpu,
  Factory,
  Hash,
  Layers,
  Tag,
  X,
} from 'lucide-react';
import {
  Button,
  Input,
  Select,
  useLocale,
  type ParsedApiError,
} from '@servexa/shared';
import type { Customer } from '../../customers/types';
import type {
  Device,
  DeviceCategoryValue,
  DevicePayload,
  DeviceStatusValue,
} from '../types';
import { DEVICE_CATEGORIES, DEVICE_STATUSES } from '../constants';
import '../devices.css';

const KNOWN_DEVICE_FIELDS = new Set([
  'customer_id',
  'serial_number',
  'name',
  'model',
  'manufacturer',
  'category',
  'installed_at',
  'status',
  'notes',
]);

export interface DeviceFormModalProps {
  open: boolean;
  initialDevice: Device | null;
  presetCustomerId?: number;
  customers: readonly Customer[];
  saving: boolean;
  apiError: ParsedApiError | null;
  onSubmit: (payload: DevicePayload) => Promise<void>;
  onClose: () => void;
}

export function DeviceFormModal({
  open,
  initialDevice,
  presetCustomerId,
  customers,
  saving,
  apiError,
  onSubmit,
  onClose,
}: DeviceFormModalProps) {
  const { t } = useLocale();
  const titleId = useId();
  const isEdit = Boolean(initialDevice);

  const [customerId, setCustomerId] = useState<string>(() =>
    initialDevice
      ? String(initialDevice.customer_id)
      : presetCustomerId
        ? String(presetCustomerId)
        : '',
  );
  const [name, setName] = useState<string>(() => initialDevice?.name ?? '');
  const [serial, setSerial] = useState<string>(
    () => initialDevice?.serial_number ?? '',
  );
  const [model, setModel] = useState<string>(() => initialDevice?.model ?? '');
  const [manufacturer, setManufacturer] = useState<string>(
    () => initialDevice?.manufacturer ?? '',
  );
  const [category, setCategory] = useState<DeviceCategoryValue>(
    () => (initialDevice?.category as DeviceCategoryValue) ?? 'other',
  );
  const [status, setStatus] = useState<DeviceStatusValue>(
    () => (initialDevice?.status as DeviceStatusValue) ?? 'active',
  );
  const [installedAt, setInstalledAt] = useState<string>(
    () => initialDevice?.installed_at ?? '',
  );
  const [notes, setNotes] = useState<string>(() => initialDevice?.notes ?? '');

  if (!open) {
    return null;
  }

  const fieldError = (key: string): string | undefined => {
    const list = apiError?.errors?.[key];
    return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
  };

  const unmatchedErrors: string[] = [];
  if (apiError?.errors) {
    for (const [key, messages] of Object.entries(apiError.errors)) {
      if (!KNOWN_DEVICE_FIELDS.has(key) && Array.isArray(messages)) {
        unmatchedErrors.push(...messages.filter(Boolean));
      }
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await onSubmit({
      customer_id: Number(customerId),
      // Optional: a device may be recorded without one
      serial_number: serial.trim() ? serial.trim() : null,
      name: name.trim(),
      model: model.trim() ? model.trim() : null,
      manufacturer: manufacturer.trim() ? manufacturer.trim() : null,
      category,
      installed_at: installedAt || null,
      status,
      notes: notes.trim() ? notes.trim() : null,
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
        className="portal-modal portal-modal--lg"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="portal-modal__header">
          <h2 id={titleId} className="portal-modal__title">
            {isEdit
              ? t.portal.devices.editDevice
              : t.portal.devices.addDevice}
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
            {apiError?.message || unmatchedErrors.length > 0 ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <div>
                  {apiError?.message ? <p>{apiError.message}</p> : null}
                  {unmatchedErrors.length > 0 ? (
                    <ul>
                      {unmatchedErrors.map((msg, idx) => (
                        <li key={`${idx}-${msg}`}>{msg}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="portal-modal-grid">
              <Select
                label={t.portal.devices.fields.customer}
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                leadingIcon={<Building2 size={20} strokeWidth={1.75} />}
                error={fieldError('customer_id')}
                disabled={saving}
                required
              >
                <option value="">
                  {t.portal.devices.fields.selectCustomer}
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.code ? `(${c.code})` : ''}
                  </option>
                ))}
              </Select>

              <Input
                label={t.portal.devices.fields.serialNumber}
                placeholder={t.portal.devices.fields.serialNumberPlaceholder}
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
                leadingIcon={<Hash size={20} strokeWidth={1.75} />}
                error={fieldError('serial_number')}
                dir="ltr"
                disabled={saving}
              />

              <Input
                label={t.portal.devices.fields.name}
                placeholder={t.portal.devices.fields.namePlaceholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                leadingIcon={<Cpu size={20} strokeWidth={1.75} />}
                error={fieldError('name')}
                disabled={saving}
                required
              />

              <Input
                label={t.portal.devices.fields.model}
                placeholder={t.portal.devices.fields.modelPlaceholder}
                value={model}
                onChange={(e) => setModel(e.target.value)}
                leadingIcon={<Tag size={20} strokeWidth={1.75} />}
                error={fieldError('model')}
                dir="ltr"
                disabled={saving}
              />

              <Input
                label={t.portal.devices.fields.manufacturer}
                placeholder={t.portal.devices.fields.manufacturerPlaceholder}
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                leadingIcon={<Factory size={20} strokeWidth={1.75} />}
                error={fieldError('manufacturer')}
                dir="ltr"
                disabled={saving}
              />

              <Select
                label={t.portal.devices.fields.category}
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as DeviceCategoryValue)
                }
                leadingIcon={<Layers size={20} strokeWidth={1.75} />}
                error={fieldError('category')}
                disabled={saving}
                required
              >
                {DEVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.devices.categories[c]}
                  </option>
                ))}
              </Select>

              <Select
                label={t.portal.devices.fields.status}
                value={status}
                onChange={(e) => setStatus(e.target.value as DeviceStatusValue)}
                error={fieldError('status')}
                disabled={saving}
              >
                {DEVICE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t.devices.statuses[s]}
                  </option>
                ))}
              </Select>

              <Input
                label={t.portal.devices.fields.installedAt}
                type="date"
                value={installedAt}
                onChange={(e) => setInstalledAt(e.target.value)}
                leadingIcon={<Calendar size={20} strokeWidth={1.75} />}
                error={fieldError('installed_at')}
                dir="ltr"
                disabled={saving}
              />
            </div>

            <div className="portal-textarea-field">
              <label className="ui-field__label" htmlFor={`${titleId}-notes`}>
                <span>{t.portal.devices.fields.notes}</span>
              </label>
              <textarea
                id={`${titleId}-notes`}
                className="portal-textarea"
                rows={3}
                placeholder={t.portal.devices.fields.notesPlaceholder}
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
              {saving
                ? t.portal.devices.actions.saving
                : t.portal.devices.actions.save}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}

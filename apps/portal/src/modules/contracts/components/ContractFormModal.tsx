import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Calendar,
  Coins,
  FileText,
  Hash,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Button,
  EntityPicker,
  Input,
  Select,
  StatusBadge,
  COVERAGE_TYPES,
  interpolate,
  useLocale,
  type CoverageType,
  type EntityPickerItem,
  serialText,
  contractLabel,
} from '@servexa/shared';
import type { Customer } from '../../customers/types';
import {
  listAvailableCustomerDevices,
  listContractDevices,
} from '../api/contracts.api';
import type {
  AvailableCustomerDevice,
  Contract,
  ContractCoveredDevice,
  ContractPayload,
} from '../types';
import type { ContractMutationError } from '../hooks/useContractMutations';
import { ContractOverlapAlert } from './ContractOverlapAlert';
import '../contracts.css';

const KNOWN_CONTRACT_FIELDS = new Set([
  'customer_id',
  'reference',
  'coverage_type',
  'certificate_number',
  'starts_at',
  'ends_at',
  'value',
  'coverage_notes',
  'device_ids',
]);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Wait for typing in the date fields to settle before asking again. */
const RANGE_DEBOUNCE_MS = 350;

type PickerDevice = AvailableCustomerDevice | ContractCoveredDevice;

type PickerLabel = Pick<PickerDevice, 'id' | 'name' | 'serial_number'>;

function isCompleteRange(startsAt: string, endsAt: string): boolean {
  return ISO_DATE.test(startsAt) && ISO_DATE.test(endsAt) && endsAt >= startsAt;
}

function parseUtcDate(value: string): number | null {
  const parts = value.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function formatUtcDate(ms: number): string {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// oxlint-disable-next-line react/only-export-components
export function computeRenewedContractDates(
  oldStartsAt: string | null | undefined,
  oldEndsAt: string | null | undefined,
): { starts_at: string; ends_at: string } {
  const startMs = oldStartsAt ? parseUtcDate(oldStartsAt) : null;
  const endMs = oldEndsAt ? parseUtcDate(oldEndsAt) : null;
  const oneDayMs = 86_400_000;

  if (startMs !== null && endMs !== null && endMs >= startMs) {
    const durationMs = endMs - startMs;
    const nextStartMs = endMs + oneDayMs;
    const nextEndMs = nextStartMs + durationMs;
    return {
      starts_at: formatUtcDate(nextStartMs),
      ends_at: formatUtcDate(nextEndMs),
    };
  }

  return {
    starts_at: '',
    ends_at: '',
  };
}

export interface ContractFormModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'renew';
  initialContract: Contract | null;
  customers: readonly Customer[];
  saving: boolean;
  apiError: ContractMutationError | null;
  onSubmit: (payload: ContractPayload) => Promise<void>;
  onClose: () => void;
}

export function ContractFormModal({
  open,
  mode,
  initialContract,
  customers,
  saving,
  apiError,
  onSubmit,
  onClose,
}: ContractFormModalProps) {
  const { t } = useLocale();
  const titleId = useId();
  const isEdit = mode === 'edit';
  const isRenew = mode === 'renew';

  const initialDates = useMemo(() => {
    if (isRenew && initialContract) {
      return computeRenewedContractDates(
        initialContract.starts_at,
        initialContract.ends_at,
      );
    }
    return {
      starts_at: initialContract?.starts_at ?? '',
      ends_at: initialContract?.ends_at ?? '',
    };
  }, [isRenew, initialContract]);

  const [customerId, setCustomerId] = useState<string>(() =>
    initialContract?.customer_id ? String(initialContract.customer_id) : '',
  );
  const [reference, setReference] = useState<string>(() =>
    isRenew ? '' : (initialContract?.reference ?? ''),
  );
  const [coverageType, setCoverageType] = useState<CoverageType | ''>(
    () => initialContract?.coverage_type ?? '',
  );
  // A renewal is a new certificate, so its number starts empty like reference
  const [certificateNumber, setCertificateNumber] = useState<string>(() =>
    isRenew ? '' : (initialContract?.certificate_number ?? ''),
  );

  const handleCoverageTypeChange = (nextType: CoverageType | '') => {
    setCoverageType(nextType);
    // The API rejects a certificate number on any other coverage type
    if (nextType !== 'certificate') {
      setCertificateNumber('');
    }
  };
  const [startsAt, setStartsAt] = useState<string>(
    () => initialDates.starts_at,
  );
  const [endsAt, setEndsAt] = useState<string>(() => initialDates.ends_at);
  const [value, setValue] = useState<string>(
    () => initialContract?.value ?? '',
  );
  const [coverageNotes, setCoverageNotes] = useState<string>(
    () => initialContract?.coverage_notes ?? '',
  );
  const [selectedDeviceIds, setSelectedDeviceIds] = useState<number[]>(() =>
    !isEdit && initialContract?.device_ids
      ? [...initialContract.device_ids]
      : [],
  );
  const [clientDateError, setClientDateError] = useState<string | null>(null);

  const numericCustomerId = Number(customerId);
  const hasCustomer = Number.isFinite(numericCustomerId) && numericCustomerId > 0;

  // The picker offers only devices free for the whole contract period, so it
  // follows the dates; a debounced copy keeps typing from firing a request per key.
  const [queryRange, setQueryRange] = useState(() => ({
    startsAt: initialDates.starts_at,
    endsAt: initialDates.ends_at,
  }));
  useEffect(() => {
    const timer = window.setTimeout(
      () => setQueryRange({ startsAt, endsAt }),
      RANGE_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [startsAt, endsAt]);

  const rangeComplete = isCompleteRange(startsAt, endsAt);
  const currentKey = `${numericCustomerId}|${startsAt}|${endsAt}`;
  const queryKey = `${numericCustomerId}|${queryRange.startsAt}|${queryRange.endsAt}`;

  const [availableDevices, setAvailableDevices] = useState<
    AvailableCustomerDevice[]
  >([]);
  /** The query the current list answers; anything else is still loading. */
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  /** Every device seen so far, to name a selected one that dropped out. */
  const [knownDevices, setKnownDevices] = useState<Map<number, PickerDevice>>(
    () => new Map(),
  );

  const remember = useCallback((devices: readonly PickerDevice[]) => {
    if (devices.length === 0) {
      return;
    }
    setKnownDevices((prev) => {
      const next = new Map(prev);
      for (const dev of devices) {
        next.set(dev.id, dev);
      }
      return next;
    });
  }, []);

  // A renewal starts with the old contract's devices selected: fetch their names
  useEffect(() => {
    if (!open || !isRenew || !initialContract) {
      return;
    }
    let active = true;
    listContractDevices(initialContract.id)
      .then((devices) => {
        if (active) {
          remember(devices);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, isRenew, initialContract, remember]);

  useEffect(() => {
    if (
      !open ||
      isEdit ||
      !hasCustomer ||
      !isCompleteRange(queryRange.startsAt, queryRange.endsAt)
    ) {
      return;
    }

    let active = true;

    listAvailableCustomerDevices(
      numericCustomerId,
      queryRange.startsAt,
      queryRange.endsAt,
    )
      .then((devices) => {
        if (active) {
          setAvailableDevices(devices);
          setFailedKey(null);
          remember(devices);
        }
      })
      .catch(() => {
        if (active) {
          setAvailableDevices([]);
          setFailedKey(queryKey);
        }
      })
      .finally(() => {
        if (active) {
          setLoadedKey(queryKey);
        }
      });

    return () => {
      active = false;
    };
  }, [
    open,
    isEdit,
    hasCustomer,
    numericCustomerId,
    queryRange,
    queryKey,
    remember,
  ]);

  const listIsCurrent = rangeComplete && loadedKey === currentKey;
  const loadingDevices = hasCustomer && rangeComplete && !listIsCurrent;

  // Selected devices the current dates rule out: kept selected, but flagged
  const unavailableSelected: PickerLabel[] = useMemo(() => {
    // A failed request says nothing about availability
    if (!listIsCurrent || failedKey === currentKey) {
      return [];
    }
    const availableIds = new Set(availableDevices.map((dev) => dev.id));
    return selectedDeviceIds
      .filter((id) => !availableIds.has(id))
      .map(
        (id): PickerLabel =>
          knownDevices.get(id) ?? { id, name: `#${id}`, serial_number: '' },
      );
  }, [
    listIsCurrent,
    failedKey,
    currentKey,
    availableDevices,
    selectedDeviceIds,
    knownDevices,
  ]);

  const pickerItems: readonly EntityPickerItem[] = useMemo(() => {
    if (!listIsCurrent) {
      return [];
    }
    return [
      ...unavailableSelected.map((dev) => ({
        id: dev.id,
        title: dev.name,
        subtitle: serialText(dev.serial_number, t),
        badge: (
          <span className="portal-contract-unavailable-badge">
            {t.portal.contracts.fields.unavailableBadge}
          </span>
        ),
      })),
      ...availableDevices.map((dev) => ({
        id: dev.id,
        title: dev.name,
        subtitle: serialText(dev.serial_number, t),
        badge: <StatusBadge status={dev.status} label={dev.status_label} />,
      })),
    ];
  }, [listIsCurrent, unavailableSelected, availableDevices, t]);

  if (!open) {
    return null;
  }

  const fieldError = (key: string): string | undefined => {
    const list = apiError?.errors?.[key];
    return Array.isArray(list) && list.length > 0 ? list.join(' ') : undefined;
  };

  const deviceIdsError = (): string | undefined => {
    if (!apiError?.errors) {
      return undefined;
    }
    const messages: string[] = [];
    for (const [key, list] of Object.entries(apiError.errors)) {
      if (
        (key === 'device_ids' || key.startsWith('device_ids.')) &&
        Array.isArray(list)
      ) {
        messages.push(...list);
      }
    }
    return messages.length > 0 ? messages.join(' ') : undefined;
  };

  const hasConflicts = (apiError?.conflicts.length ?? 0) > 0;

  const unmatchedErrors: string[] = [];
  if (apiError?.errors) {
    for (const [key, messages] of Object.entries(apiError.errors)) {
      if (
        !KNOWN_CONTRACT_FIELDS.has(key) &&
        !key.startsWith('device_ids.') &&
        Array.isArray(messages)
      ) {
        for (const msg of messages) {
          if (msg) {
            unmatchedErrors.push(msg);
          }
        }
      }
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setClientDateError(null);

    if (startsAt && endsAt && endsAt < startsAt) {
      setClientDateError(t.portal.contracts.fields.endsAtBeforeStartsAt);
      return;
    }

    const payload: ContractPayload = {
      customer_id: Number(customerId),
      reference: reference.trim() === '' ? null : reference.trim(),
      coverage_type: coverageType as CoverageType,
      certificate_number:
        coverageType === 'certificate' ? certificateNumber.trim() : null,
      starts_at: startsAt,
      ends_at: endsAt,
      value: value.trim() !== '' ? Number(value) : null,
      coverage_notes: coverageNotes.trim() ? coverageNotes.trim() : null,
    };

    if (!isEdit) {
      payload.device_ids = selectedDeviceIds;
    }

    await onSubmit(payload);
  };

  const dialogTitle = isRenew
    ? t.portal.contracts.renewContractTitle
    : isEdit
      ? t.portal.contracts.editContract
      : t.portal.contracts.addContract;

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
            {dialogTitle}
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
            {isRenew && initialContract ? (
              <div className="portal-renew-banner">
                <RefreshCw size={18} strokeWidth={1.75} />
                <span>
                  {interpolate(t.portal.contracts.renewContractBanner, {
                    reference: contractLabel(initialContract),
                  })}
                </span>
              </div>
            ) : null}

            {hasConflicts && apiError ? (
              <ContractOverlapAlert error={apiError} onNavigate={onClose} />
            ) : null}

            {(apiError?.message && !hasConflicts) || unmatchedErrors.length > 0 ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <div>
                  {apiError?.message && !hasConflicts ? <p>{apiError.message}</p> : null}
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
                label={t.portal.contracts.fields.customer}
                value={customerId}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setCustomerId(nextVal);
                  setSelectedDeviceIds([]);
                }}
                leadingIcon={<Building2 size={20} strokeWidth={1.75} />}
                error={fieldError('customer_id')}
                disabled={saving}
                required
              >
                <option value="">
                  {t.portal.contracts.fields.selectCustomer}
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.code ? `(${c.code})` : ''}
                  </option>
                ))}
              </Select>

              <Input
                label={t.portal.contracts.fields.reference}
                placeholder={t.portal.contracts.fields.referencePlaceholder}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                leadingIcon={<Hash size={20} strokeWidth={1.75} />}
                error={fieldError('reference')}
                dir="ltr"
                disabled={saving}
              />

              <Select
                label={t.portal.contracts.fields.coverageType}
                value={coverageType}
                onChange={(e) =>
                  handleCoverageTypeChange(e.target.value as CoverageType | '')
                }
                leadingIcon={<ShieldCheck size={20} strokeWidth={1.75} />}
                error={fieldError('coverage_type')}
                disabled={saving}
                required
              >
                <option value="">
                  {t.portal.contracts.fields.selectCoverageType}
                </option>
                {COVERAGE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t.portal.contracts.coverageTypes[type]}
                  </option>
                ))}
              </Select>

              {coverageType === 'certificate' ? (
                <Input
                  label={t.portal.contracts.fields.certificateNumber}
                  placeholder={
                    t.portal.contracts.fields.certificateNumberPlaceholder
                  }
                  value={certificateNumber}
                  onChange={(e) => setCertificateNumber(e.target.value)}
                  leadingIcon={<FileText size={20} strokeWidth={1.75} />}
                  error={fieldError('certificate_number')}
                  dir="ltr"
                  disabled={saving}
                  required
                />
              ) : null}

              <Input
                label={t.portal.contracts.fields.value}
                type="number"
                min="0"
                step="0.01"
                placeholder={t.portal.contracts.fields.valuePlaceholder}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                leadingIcon={<Coins size={20} strokeWidth={1.75} />}
                error={fieldError('value')}
                dir="ltr"
                disabled={saving}
              />

              <Input
                label={t.portal.contracts.fields.startsAt}
                type="date"
                value={startsAt}
                onChange={(e) => {
                  setStartsAt(e.target.value);
                  setClientDateError(null);
                }}
                leadingIcon={<Calendar size={20} strokeWidth={1.75} />}
                error={fieldError('starts_at')}
                dir="ltr"
                disabled={saving}
                required
              />

              <Input
                label={t.portal.contracts.fields.endsAt}
                type="date"
                value={endsAt}
                onChange={(e) => {
                  setEndsAt(e.target.value);
                  setClientDateError(null);
                }}
                leadingIcon={<Calendar size={20} strokeWidth={1.75} />}
                error={clientDateError ?? fieldError('ends_at')}
                dir="ltr"
                disabled={saving}
                required
              />
            </div>

            <div className="portal-textarea-field">
              <label className="ui-field__label" htmlFor={`${titleId}-notes`}>
                <FileText size={16} strokeWidth={1.75} />
                <span>{t.portal.contracts.fields.coverageNotes}</span>
              </label>
              <textarea
                id={`${titleId}-notes`}
                className="portal-textarea"
                rows={3}
                placeholder={t.portal.contracts.fields.coverageNotesPlaceholder}
                value={coverageNotes}
                onChange={(e) => setCoverageNotes(e.target.value)}
                disabled={saving}
              />
              {fieldError('coverage_notes') ? (
                <p className="ui-field__error" role="alert">
                  {fieldError('coverage_notes')}
                </p>
              ) : null}
            </div>

            {!isEdit ? (
              <>
                {unavailableSelected.length > 0 ? (
                  <div
                    className="portal-alert portal-alert--warning portal-contract-unavailable"
                    role="alert"
                  >
                    <AlertTriangle size={20} strokeWidth={1.75} />
                    <div>
                      <p>
                        {interpolate(
                          t.portal.contracts.fields.unavailableSelected,
                          {
                            devices: unavailableSelected
                              .map((dev) => dev.serial_number || dev.name)
                              .join(t.portal.imports.listSeparator),
                          },
                        )}
                      </p>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={saving}
                        onClick={() => {
                          const drop = new Set(
                            unavailableSelected.map((dev) => dev.id),
                          );
                          setSelectedDeviceIds((prev) =>
                            prev.filter((id) => !drop.has(id)),
                          );
                        }}
                      >
                        {t.portal.contracts.fields.removeUnavailable}
                      </Button>
                    </div>
                  </div>
                ) : null}

                <EntityPicker
                  label={t.portal.contracts.fields.devices}
                  helperText={t.portal.contracts.fields.devicesHelper}
                  items={pickerItems}
                  selectedIds={selectedDeviceIds}
                  onChange={setSelectedDeviceIds}
                  loading={loadingDevices}
                  searchPlaceholder={
                    hasCustomer && rangeComplete
                      ? t.portal.contracts.fields.deviceSearchPlaceholder
                      : undefined
                  }
                  emptyMessage={
                    !hasCustomer
                      ? t.portal.contracts.fields.selectCustomerFirst
                      : !rangeComplete
                        ? t.portal.contracts.fields.datesFirst
                        : t.portal.contracts.fields.noAvailableDevices
                  }
                  error={hasConflicts ? undefined : deviceIdsError()}
                  disabled={saving || !hasCustomer || !rangeComplete}
                />
              </>
            ) : null}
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
                ? t.portal.contracts.actions.saving
                : t.portal.contracts.actions.save}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}

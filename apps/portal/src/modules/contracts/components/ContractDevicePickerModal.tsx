import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  Button,
  EntityPicker,
  StatusBadge,
  useLocale,
  type EntityPickerItem,
  serialText,
} from '@servexa/shared';
import { listAvailableCustomerDevices } from '../api/contracts.api';
import type { AvailableCustomerDevice } from '../types';
import type { ContractMutationError } from '../hooks/useContractMutations';
import { ContractOverlapAlert } from './ContractOverlapAlert';
import '../contracts.css';

export interface ContractDevicePickerModalProps {
  open: boolean;
  customerId: number;
  /** The contract's own dates: devices are offered only if free for all of them. */
  startsAt: string;
  endsAt: string;
  acting: boolean;
  apiError: ContractMutationError | null;
  onAttach: (deviceIds: number[]) => Promise<void>;
  onClose: () => void;
}

export function ContractDevicePickerModal({
  open,
  customerId,
  startsAt,
  endsAt,
  acting,
  apiError,
  onAttach,
  onClose,
}: ContractDevicePickerModalProps) {
  const { t } = useLocale();
  const titleId = useId();

  const [availableDevices, setAvailableDevices] = useState<
    AvailableCustomerDevice[]
  >([]);
  const [loadingDevices, setLoadingDevices] = useState<boolean>(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    if (!open || !Number.isFinite(customerId) || customerId <= 0) {
      return;
    }

    let active = true;

    listAvailableCustomerDevices(customerId, startsAt, endsAt)
      .then((items) => {
        if (active) {
          setAvailableDevices(items);
        }
      })
      .catch(() => {
        if (active) {
          setAvailableDevices([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoadingDevices(false);
        }
      });

    return () => {
      active = false;
    };
  }, [open, customerId, startsAt, endsAt]);

  const pickerItems: readonly EntityPickerItem[] = useMemo(
    () =>
      availableDevices.map((dev) => ({
        id: dev.id,
        title: dev.name,
        subtitle: serialText(dev.serial_number, t),
        badge: <StatusBadge status={dev.status} label={dev.status_label} />,
      })),
    [availableDevices, t],
  );

  if (!open) {
    return null;
  }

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

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      return;
    }
    await onAttach(selectedIds);
  };

  return (
    <div
      className="portal-modal-backdrop"
      onClick={() => {
        if (!acting) {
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
            {t.portal.contracts.detail.pickerModalTitle}
          </h2>
          <Button
            variant="ghost"
            size="md"
            iconOnly
            icon={<X size={18} strokeWidth={1.75} aria-hidden="true" />}
            disabled={acting}
            onClick={onClose}
            aria-label={t.controls.closeSheet}
          />
        </header>

        <form onSubmit={handleSubmit} noValidate className="portal-modal__form">
          <div className="portal-modal__body">
            {apiError && apiError.conflicts.length > 0 ? (
              <ContractOverlapAlert error={apiError} onNavigate={onClose} />
            ) : apiError?.message && !deviceIdsError() ? (
              <div className="portal-alert portal-alert--error" role="alert">
                <AlertCircle size={20} strokeWidth={1.75} />
                <span>{apiError.message}</span>
              </div>
            ) : null}

            <EntityPicker
              label={t.portal.contracts.detail.coveredDevicesTitle}
              helperText={t.portal.contracts.detail.pickerModalSubtitle}
              items={pickerItems}
              selectedIds={selectedIds}
              onChange={setSelectedIds}
              loading={loadingDevices}
              searchPlaceholder={
                t.portal.contracts.fields.deviceSearchPlaceholder
              }
              emptyMessage={t.portal.contracts.fields.noAvailableDevices}
              error={apiError && apiError.conflicts.length > 0 ? undefined : (deviceIdsError() ?? apiError?.message)}
              disabled={acting}
            />
          </div>

          <footer className="portal-modal__footer">
            <Button
              size="lg"
              type="button"
              variant="ghost"
              disabled={acting}
              onClick={onClose}
            >
              {t.portal.common.cancel}
            </Button>
            <Button
              size="lg"
              type="submit"
              variant="primary"
              loading={acting}
              disabled={selectedIds.length === 0}
            >
              {acting
                ? t.portal.contracts.detail.attachingBtn
                : t.portal.contracts.detail.attachSelectedBtn}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}

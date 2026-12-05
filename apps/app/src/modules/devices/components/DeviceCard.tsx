import { memo } from 'react';
import { Building2, Cpu } from 'lucide-react';
import { StatusBadge, WarrantyBadge, SerialNumber } from '@servexa/shared';
import type { Device } from '../types';
import '../devices.css';

export interface DeviceCardProps {
  device: Device;
  onSelect: (device: Device) => void;
}

/** Memoised: a card re-renders only when its own device changes. */
export const DeviceCard = memo(function DeviceCard({ device, onSelect }: DeviceCardProps) {
  return (
    <button
      type="button"
      className="device-card"
      onClick={() => onSelect(device)}
    >
      <div className="device-card__header">
        <div className="device-card__title-wrap">
          <span className="device-card__name">{device.name}</span>
          <SerialNumber value={device.serial_number} className="device-card__serial" />
        </div>
        <StatusBadge status={device.status} label={device.status_label} />
      </div>

      <div className="device-card__meta">
        <span className="device-card__category">
          <Cpu size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{device.category_label}</span>
        </span>

        {device.customer ? (
          <span className="device-card__category">
            <Building2 size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{device.customer.name}</span>
          </span>
        ) : null}

        <WarrantyBadge
          warrantyEndsAt={device.warranty_ends_at}
          warrantyDaysRemaining={device.warranty_days_remaining}
        />
      </div>
    </button>
  );
});

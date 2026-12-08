import { memo } from 'react';
import { Building2, Calendar, FileText } from 'lucide-react';
import { formatCoverage, useLocale, SerialNumber, contractLabel } from '@servexa/shared';
import { formatDate, selectPlural } from '@servexa/shared';
import type { WarrantyDevice, WarrantyUrgencyTone } from '../types';
import '../warranties.css';

export interface WarrantyRowProps {
  device: WarrantyDevice;
  onSelect: (device: WarrantyDevice) => void;
}

// oxlint-disable-next-line react/only-export-components
export function getWarrantyUrgencyTone(
  daysRemaining: number | null,
): WarrantyUrgencyTone {
  const days = daysRemaining ?? 0;
  if (days < 0) {
    return 'danger';
  }
  if (days <= 7) {
    return 'warning';
  }
  return 'neutral';
}

/** Memoised: a row re-renders only when its own device changes. */
export const WarrantyRow = memo(function WarrantyRow({ device, onSelect }: WarrantyRowProps) {
  const { locale, t } = useLocale();
  const days = device.warranty_days_remaining ?? 0;
  const tone = getWarrantyUrgencyTone(days);

  const figureText =
    days === 0
      ? t.warranties.figure.endsToday
      : days > 0
        ? selectPlural(t.warranties.figure.remaining, days, locale)
        : selectPlural(t.warranties.figure.expired, Math.abs(days), locale);

  return (
    <div
      role="button"
      tabIndex={0}
      className="warranty-row"
      onClick={() => onSelect(device)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(device);
        }
      }}
    >
      <div className="warranty-row__details">
        <span className="warranty-row__name">{device.name}</span>
        <SerialNumber value={device.serial_number} className="warranty-row__serial" />

        <div className="warranty-row__meta">
          {device.customer ? (
            <span className="warranty-row__chip">
              <Building2 size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{device.customer.name}</span>
            </span>
          ) : null}

          {device.active_contract ? (
            <span className="warranty-row__chip">
              <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
              <bdi dir="ltr" className="warranty-row__contract-ref">
                {contractLabel(device.active_contract)}
              </bdi>
              <span>({formatCoverage(device.active_contract)})</span>
            </span>
          ) : null}

          {device.warranty_ends_at ? (
            <span className="warranty-row__chip">
              <Calendar size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="warranty-row__date">
                {formatDate(device.warranty_ends_at, locale)}
              </span>
            </span>
          ) : null}
        </div>
      </div>

      <div className={`warranty-row__figure warranty-row__figure--${tone}`}>
        <span>{figureText}</span>
      </div>
    </div>
  );
});

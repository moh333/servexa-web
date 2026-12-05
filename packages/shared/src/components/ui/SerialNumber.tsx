import { useLocale } from '../../context/LocaleContext';
import './ui.css';

export interface SerialNumberProps {
  value: string | null | undefined;
  className?: string;
}

/**
 * A device's serial, left to right; or, for a device recorded without one,
 * "no serial number" in muted text, never a blank that reads as a failure.
 */
export function SerialNumber({ value, className = '' }: SerialNumberProps) {
  const { t } = useLocale();
  const serial = (value ?? '').trim();

  if (!serial) {
    return <span className={`ui-serial ui-serial--missing ${className}`.trim()}>{t.devices.noSerial}</span>;
  }
  return (
    <bdi dir="ltr" className={`ui-serial ${className}`.trim()}>
      {serial}
    </bdi>
  );
}

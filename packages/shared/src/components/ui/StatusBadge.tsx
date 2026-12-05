import './ui.css';

export type DeviceStatusValue =
  | 'active'
  | 'under_maintenance'
  | 'retired'
  | 'unscheduled'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'skipped'
  | 'expired'
  | 'cancelled'
  | string;

export interface StatusBadgeProps {
  status: DeviceStatusValue;
  label: string;
  className?: string;
}

export function StatusBadge({
  status,
  label,
  className = '',
}: StatusBadgeProps) {
  const variant =
    status === 'active' || status === 'completed'
      ? 'active'
      : status === 'under_maintenance' ||
          status === 'in_progress' ||
          status === 'scheduled' ||
          status === 'unscheduled'
        ? 'maintenance'
        : 'retired';

  return (
    <span
      className={`ui-status-badge ui-status-badge--${variant} ${className}`.trim()}
    >
      <span className="ui-status-badge__dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

import { useLocale } from '@servexa/shared';
import { formatNumber, interpolate } from '@servexa/shared';
import type { WarrantySegment, WarrantySummaryCounts } from '../types';
import '../warranties.css';

export interface WarrantySummaryBarProps {
  /** None while the list is narrowed to one contract instead of a segment. */
  selected: WarrantySegment | null;
  summary: WarrantySummaryCounts | null;
  /** The tenant's contract_alert_days: the window the expiring count covers. */
  alertDays: number;
  onSelect: (segment: WarrantySegment) => void;
}

export function WarrantySummaryBar({
  selected,
  summary,
  alertDays,
  onSelect,
}: WarrantySummaryBarProps) {
  const { locale, t } = useLocale();

  const formatCount = (n: number | undefined): string => {
    // Not loaded, or failed: a dash, never a zero that reads as a count
    if (summary === null) {
      return '—';
    }
    return formatNumber(n ?? 0, locale);
  };

  const segments: readonly {
    key: WarrantySegment;
    label: string;
    count: string;
  }[] = [
    {
      key: 'expired',
      label: t.warranties.segments.expired,
      count: formatCount(summary?.expired),
    },
    {
      key: 'expiring',
      label: interpolate(t.warranties.segments.expiring, {
        n: formatNumber(alertDays, locale),
      }),
      count: formatCount(summary?.expiring_30),
    },
    {
      key: 'active',
      label: t.warranties.segments.active,
      count: formatCount(summary?.active),
    },
  ];

  return (
    <div
      className="warranty-summary-bar"
      role="tablist"
      aria-label={t.warranties.title}
    >
      {segments.map((seg) => {
        const isActive = selected === seg.key;
        return (
          <button
            key={seg.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`warranty-summary-segment ${isActive ? 'warranty-summary-segment--active' : ''}`.trim()}
            onClick={() => onSelect(seg.key)}
          >
            <span className="warranty-summary-segment__count">
              {seg.count}
            </span>
            <span className="warranty-summary-segment__label">
              {seg.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

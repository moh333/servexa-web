import {
  formatNumber,
  selectPlural,
  useLocale,
} from '@servexa/shared';
import type { DeviceWarrantySummary } from '../../devices';
import {
  WARRANTY_SEGMENTS,
  segmentCount,
  type WarrantySegment,
} from '../types';
import { FilterTile } from '../../../ui/FilterTile';

const SEGMENT_TONE = {
  expired: 'danger',
  expiring: 'warning',
  active: 'success',
} as const;

export interface WarrantySummaryBarProps {
  summary: DeviceWarrantySummary | null;
  /** The window the expiring count used, from the summary's own response. */
  alertDays: number | null;
  active: WarrantySegment;
  onSelect: (segment: WarrantySegment) => void;
}

export function WarrantySummaryBar({
  summary,
  alertDays,
  active,
  onSelect,
}: WarrantySummaryBarProps) {
  const { locale, t } = useLocale();
  const tw = t.portal.warrantiesWorklist;

  const label = (segment: WarrantySegment): string => {
    if (segment === 'expiring') {
      return alertDays !== null
        ? selectPlural(tw.segments.expiringWithin, alertDays, locale)
        : tw.segmentHints.expiring;
    }
    return tw.segments[segment];
  };

  return (
    <div className="portal-warranty-summary" role="group" aria-label={tw.summaryAria}>
      {WARRANTY_SEGMENTS.map((segment) => {
        const selected = segment === active;
        return (
          <FilterTile
            key={segment}
            tone={segment in SEGMENT_TONE ? SEGMENT_TONE[segment as keyof typeof SEGMENT_TONE] : 'neutral'}
            pressed={selected}
            title={tw.segmentHints[segment]}
            count={summary ? formatNumber(segmentCount(summary, segment), locale) : '—'}
            label={label(segment)}
            onToggle={() => onSelect(segment)}
          />
        );
      })}
    </div>
  );
}

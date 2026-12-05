import { useCachedQuery, useLocale } from '@servexa/shared';
import { useOwner } from '../../../offline/useOutbox';
import { getWarrantySummary } from '../api/warranties.api';
import type { WarrantySummaryCounts } from '../types';

export interface UseWarrantySummaryResult {
  summary: WarrantySummaryCounts | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useWarrantySummary(): UseWarrantySummaryResult {
  const { locale, t } = useLocale();
  const owner = useOwner();
  const query = useCachedQuery(owner ? `warranty-summary|${owner}|${locale}` : null, getWarrantySummary, t.errors.warrantiesLoadFailed);
  return { summary: query.data, loading: query.loading, error: query.error, refresh: query.refresh };
}

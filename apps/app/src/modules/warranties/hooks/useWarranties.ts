import { useEffect, useState } from 'react';
import { usePagedList, useLocale } from '@servexa/shared';
import { useOwner } from '../../../offline/useOutbox';
import { listWarrantyDevices } from '../api/warranties.api';
import type { WarrantyContractFilter, WarrantyDevice, WarrantyPaginationMeta, WarrantySegment } from '../types';
import { rememberAlertDays, rememberedAlertDays } from '../lib/alertWindow';

export interface UseWarrantiesResult {
  devices: WarrantyDevice[];
  /** The tenant's contract_alert_days, as the last answer gave it. */
  alertDays: number;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  refresh: () => void;
}

export function useWarranties(segment: WarrantySegment, filter: WarrantyContractFilter | null = null): UseWarrantiesResult {
  const { locale, t } = useLocale();
  const owner = useOwner();
  const key = owner ? `warranties|${owner}|${locale}|${segment}|${JSON.stringify(filter)}` : null;
  const list = usePagedList<WarrantyDevice, WarrantyPaginationMeta>(
    key,
    (page) => listWarrantyDevices({ warranty: segment, page, filter }),
    t.errors.warrantiesLoadFailed,
  );

  // The last answer's window, else the one remembered from an earlier visit
  const [remembered] = useState<number>(() => rememberedAlertDays());
  const answeredDays = list.meta?.contract_alert_days;
  const alertDays = typeof answeredDays === 'number' && Number.isInteger(answeredDays) && answeredDays > 0 ? answeredDays : remembered;
  useEffect(() => {
    rememberAlertDays(answeredDays);
  }, [answeredDays]);

  return {
    devices: list.items,
    alertDays,
    loading: list.loading,
    loadingMore: list.loadingMore,
    error: list.items.length > 0 ? null : list.error,
    hasMore: list.hasMore,
    loadMore: list.loadMore,
    refresh: list.refresh,
  };
}

import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '@servexa/shared';
import { apiError } from '@servexa/shared';
import { listWarrantyDevices } from '../api/warranties.api';
import type { WarrantyContractFilter, WarrantyDevice, WarrantySegment } from '../types';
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

export function useWarranties(
  segment: WarrantySegment,
  filter: WarrantyContractFilter | null = null,
): UseWarrantiesResult {
  const { locale, t } = useLocale();
  const [devices, setDevices] = useState<WarrantyDevice[]>([]);
  const [alertDays, setAlertDays] = useState<number>(() => rememberedAlertDays());
  const [page, setPage] = useState<number>(1);
  const [lastPage, setLastPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  useEffect(() => {
    let active = true;

    listWarrantyDevices({ warranty: segment, page: 1, filter })
      .then((res) => {
        if (active) {
          setDevices(res.data);
          const days = rememberAlertDays(res.meta.contract_alert_days);
          if (days !== null) {
            setAlertDays(days);
          }
          setPage(res.meta.current_page);
          setLastPage(res.meta.last_page);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(apiError(err, t.errors.warrantiesLoadFailed).message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [segment, filter, locale, refreshTick, t.errors.warrantiesLoadFailed]);

  const loadMore = useCallback(() => {
    if (loading || loadingMore || page >= lastPage) {
      return;
    }

    const nextPage = page + 1;
    setLoadingMore(true);

    listWarrantyDevices({ warranty: segment, page: nextPage, filter })
      .then((res) => {
        setDevices((prev) => {
          const existingIds = new Set(prev.map((d) => d.id));
          const appended = res.data.filter((d) => !existingIds.has(d.id));
          return [...prev, ...appended];
        });
        setPage(res.meta.current_page);
        setLastPage(res.meta.last_page);
      })
      .catch((err: unknown) => {
        setError(apiError(err, t.errors.warrantiesLoadFailed).message);
      })
      .finally(() => {
        setLoadingMore(false);
      });
  }, [
    loading,
    loadingMore,
    page,
    lastPage,
    segment,
    filter,
    t.errors.warrantiesLoadFailed,
  ]);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    setRefreshTick((prev) => prev + 1);
  }, []);

  return {
    devices,
    alertDays,
    loading,
    loadingMore,
    error,
    hasMore: page < lastPage,
    loadMore,
    refresh,
  };
}

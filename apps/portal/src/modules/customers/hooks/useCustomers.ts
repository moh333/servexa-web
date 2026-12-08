import { useCallback, useEffect, useState } from 'react';
import { apiError, useLocale } from '@servexa/shared';
import { listCustomers } from '../api/customers.api';
import type { Customer } from '../types';

export interface UseCustomersParams {
  area_code: string;
  search: string;
  page: number;
  importId?: number | null;
}

export interface UseCustomersResult {
  customers: Customer[];
  currentPage: number;
  lastPage: number;
  total: number;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useCustomers({
  area_code,
  search,
  page,
  importId = null,
}: UseCustomersParams): UseCustomersResult {
  const { locale, t } = useLocale();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [lastPage, setLastPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  useEffect(() => {
    let active = true;

    listCustomers({
      area_code,
      search,
      page,
      import_id: importId,
    })
      .then((res) => {
        if (active) {
          setCustomers(res.data);
          setCurrentPage(res.meta.current_page);
          setLastPage(res.meta.last_page);
          setTotal(res.meta.total);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(apiError(err, t.portal.customers.loadFailed).message);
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
  }, [
    area_code,
    search,
    page,
    importId,
    locale,
    refreshTick,
    t.portal.customers.loadFailed,
  ]);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    setRefreshTick((prev) => prev + 1);
  }, []);

  return {
    customers,
    currentPage,
    lastPage,
    total,
    loading,
    error,
    refresh,
  };
}

import { useCallback, useEffect, useState } from 'react';
import { apiError, useLocale } from '@servexa/shared';
import {
  getServiceRequest,
  listServiceRequests,
  type ListServiceRequestsParams,
} from '../api/visits.api';
import type { PaginatedServiceRequestsResponse, ServiceRequest } from '../types';

type Loaded<T> = { key: string; data: T | null; error: string | null };

/**
 * Loads one value per key; loading while the latest result is for an
 * older key. Refresh bumps the key.
 */
function useKeyedLoad<T>(baseKey: string, load: () => Promise<T>, fallback: string) {
  const [tick, setTick] = useState<number>(0);
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  const key = `${baseKey}#${tick}`;

  useEffect(() => {
    let active = true;
    load()
      .then((data) => {
        if (active) {
          setLoaded({ key, data, error: null });
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setLoaded({ key, data: null, error: apiError(err, fallback).message });
        }
      });
    return () => {
      active = false;
    };
    // load is rebuilt each render; the key names what it loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fallback]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);
  return { loaded, loading: loaded?.key !== key, refresh };
}

export function useServiceRequests(params: ListServiceRequestsParams) {
  const { locale, t } = useLocale();
  const { loaded, loading, refresh } = useKeyedLoad<PaginatedServiceRequestsResponse>(
    `${locale}|${JSON.stringify(params)}`,
    () => listServiceRequests(params),
    t.portal.visits.loadFailed,
  );
  return {
    // Keep the last page on screen while the next loads
    requests: loaded?.data?.data ?? [],
    meta: loaded?.data?.meta ?? null,
    loading,
    error: loading ? null : (loaded?.error ?? null),
    refresh,
  };
}

export function useServiceRequest(id: number) {
  const { locale, t } = useLocale();
  const { loaded, loading, refresh } = useKeyedLoad<ServiceRequest>(
    `${locale}|${id}`,
    () => getServiceRequest(id),
    t.portal.visits.detailLoadFailed,
  );
  // A close or reopen answers with the request; it shows until the next load
  const [changed, setChanged] = useState<{ key: string; request: ServiceRequest } | null>(null);
  const fetched = loaded?.data ?? null;
  const request =
    changed && loaded && changed.key === loaded.key
      ? { ...changed.request, visits: changed.request.visits ?? fetched?.visits }
      : fetched;
  const setRequest = useCallback(
    (next: ServiceRequest) => {
      if (loaded) {
        setChanged({ key: loaded.key, request: next });
      }
    },
    [loaded],
  );
  return {
    request,
    setRequest,
    loading: loading && request === null,
    error: loading ? null : (loaded?.error ?? null),
    refresh,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiError } from './client';
import { memoryGet, memorySet } from './memoryCache';

export interface CachedQuery<T> {
  data: T | null;
  /** Nothing to show yet, and the answer is on its way. */
  loading: boolean;
  /** Showing the kept answer while asking again. */
  revalidating: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * One fetched value, kept in memory under its key: shown at once when the
 * screen opens again, then replaced by the server's fresh answer.
 *
 * key: everything the answer depends on (ids, user, locale); null to wait.
 */
export function useCachedQuery<T>(key: string | null, fetcher: () => Promise<T>, errorFallback?: string): CachedQuery<T> {
  const [dataKey, setDataKey] = useState<string | null>(key);
  const [data, setData] = useState<T | null>(() => memoryGet<T>(key) ?? null);
  const [fetching, setFetching] = useState<boolean>(key !== null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState<number>(0);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  if (dataKey !== key) {
    setDataKey(key);
    setData(memoryGet<T>(key) ?? null);
    setError(null);
    setFetching(key !== null);
  }

  useEffect(() => {
    if (key === null) {
      return;
    }
    let active = true;
    fetcherRef
      .current()
      .then((value) => {
        if (active) {
          memorySet(key, value);
          setData(value);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(apiError(err, errorFallback).message);
        }
      })
      .finally(() => {
        if (active) {
          setFetching(false);
        }
      });
    return () => {
      active = false;
    };
  }, [key, tick, errorFallback]);

  const refresh = useCallback(() => {
    setFetching(true);
    setTick((value) => value + 1);
  }, []);

  return { data, loading: data === null && fetching, revalidating: data !== null && fetching, error, refresh };
}

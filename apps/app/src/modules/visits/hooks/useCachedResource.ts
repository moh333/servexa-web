import { useCallback, useEffect, useRef, useState } from 'react';
import { apiError, memoryGet, memorySet, useLocale } from '@servexa/shared';
import { cacheGet, cacheSet } from '../../../offline/cache';
import { useOwner } from '../../../offline/useOutbox';

export interface CachedResource<T> {
  data: T | null;
  loading: boolean;
  /** Set when the network failed; data may still be shown from the phone. */
  error: string | null;
  /** When the copy shown was saved, if it came from the phone. */
  savedAt: string | null;
  /** When the server last answered, as Date.now(); null before that. */
  fetchedAt: number | null;
  refresh: () => void;
}

/**
 * Show the phone's copy at once, then replace it with the server's. With no
 * signal the copy stays, with when it was saved; with no copy, the error.
 * The last answer is also kept in memory, so a screen opened again in the
 * same session paints it in its first frame rather than after the phone's
 * storage answers.
 */
export function useCachedResource<T>(
  cacheKey: string | null,
  fetcher: () => Promise<T>,
  onFetched?: (value: T, owner: string) => void,
): CachedResource<T> {
  const owner = useOwner();
  const { locale } = useLocale();
  const memoryKey = owner && cacheKey ? `resource|${owner}|${cacheKey}|${locale}` : null;
  const [data, setData] = useState<T | null>(() => memoryGet<T>(memoryKey) ?? null);
  // The request whose answer (or failure) is in: loading until it is this one
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [tick, setTick] = useState<number>(0);
  const fetcherRef = useRef(fetcher);
  const onFetchedRef = useRef(onFetched);
  useEffect(() => {
    fetcherRef.current = fetcher;
    onFetchedRef.current = onFetched;
  });

  const requestKey = owner && cacheKey ? `${owner}|${cacheKey}|${tick}|${locale}` : null;
  const loading = requestKey !== null && settledKey !== requestKey;

  useEffect(() => {
    if (!owner || !cacheKey || !requestKey) {
      return;
    }
    let active = true;

    void cacheGet<T>(owner, cacheKey).then((cached) => {
      if (active && cached) {
        setData((current) => current ?? cached.value);
        setSavedAt((current) => current ?? cached.savedAt);
      }
    });

    fetcherRef
      .current()
      .then((value) => {
        if (!active) {
          return;
        }
        setData(value);
        memorySet(`resource|${owner}|${cacheKey}|${locale}`, value);
        setFetchedAt(Date.now());
        setSavedAt(null);
        setError(null);
        void cacheSet(owner, cacheKey, value);
        onFetchedRef.current?.(value, owner);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(apiError(err).message);
        }
      })
      .finally(() => {
        if (active) {
          setSettledKey(requestKey);
        }
      });

    return () => {
      active = false;
    };
  }, [owner, cacheKey, requestKey, locale]);

  const refresh = useCallback(() => setTick((value) => value + 1), []);

  return { data, loading, error, savedAt, fetchedAt, refresh };
}

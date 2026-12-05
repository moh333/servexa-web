import { useCallback, useEffect, useRef, useState } from 'react';
import { apiError } from './client';
import { memoryGet, memorySet } from './memoryCache';

export interface PageMeta {
  current_page: number;
  last_page: number;
  total: number;
}

export interface Page<T, M extends PageMeta = PageMeta> {
  data: T[];
  meta: M;
}

export interface PagedList<T, M extends PageMeta = PageMeta> {
  items: T[];
  /** The server's count for the whole query, not the loaded rows'. */
  total: number | null;
  meta: M | null;
  /** Nothing to show yet, and the first page is on its way. */
  loading: boolean;
  /** Showing kept rows while the first page is fetched again. */
  revalidating: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  refresh: () => void;
}

interface Entry<T, M> {
  items: T[];
  page: number;
  lastPage: number;
  meta: M | null;
}

const EMPTY = { items: [], page: 0, lastPage: 1, meta: null };

/**
 * A server-paged list: the server filters, sorts and counts, and pages
 * are appended as the user scrolls. The rows loaded under the same key are
 * kept in memory, so going back to a list shows it at once while its first
 * page is fetched again.
 *
 * key: everything the query depends on (filters, user, locale); null to wait.
 */
export function usePagedList<T extends { id: number }, M extends PageMeta = PageMeta>(
  key: string | null,
  fetchPage: (page: number) => Promise<Page<T, M>>,
  errorFallback?: string,
): PagedList<T, M> {
  const [entryKey, setEntryKey] = useState<string | null>(key);
  const [entry, setEntry] = useState<Entry<T, M>>(() => memoryGet<Entry<T, M>>(key) ?? EMPTY);
  const [fetching, setFetching] = useState<boolean>(key !== null);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState<number>(0);
  const fetchRef = useRef(fetchPage);
  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  // A new query: show what is kept for it (or nothing) in the same render
  if (entryKey !== key) {
    setEntryKey(key);
    setEntry(memoryGet<Entry<T, M>>(key) ?? EMPTY);
    setError(null);
    setFetching(key !== null);
  }

  useEffect(() => {
    if (key === null) {
      return;
    }
    let active = true;
    fetchRef
      .current(1)
      .then((first) => {
        if (!active) {
          return;
        }
        setEntry((current) => {
          // Keep later pages already loaded; the first is replaced as it is now
          const fresh = new Set(first.data.map((item) => item.id));
          const rest = current.page > 1 ? current.items.slice(first.data.length).filter((item) => !fresh.has(item.id)) : [];
          const next = {
            items: [...first.data, ...rest],
            page: rest.length > 0 ? current.page : first.meta.current_page,
            lastPage: first.meta.last_page,
            meta: first.meta,
          };
          memorySet(key, next);
          return next;
        });
        setError(null);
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

  const loadMore = useCallback(() => {
    if (key === null || fetching || loadingMore || entry.page >= entry.lastPage) {
      return;
    }
    const requestKey = key;
    setLoadingMore(true);
    fetchRef
      .current(entry.page + 1)
      .then((next) => {
        setEntry((current) => {
          const known = new Set(current.items.map((item) => item.id));
          const merged = {
            items: [...current.items, ...next.data.filter((item) => !known.has(item.id))],
            page: next.meta.current_page,
            lastPage: next.meta.last_page,
            meta: next.meta,
          };
          memorySet(requestKey, merged);
          return merged;
        });
      })
      .catch((err: unknown) => setError(apiError(err, errorFallback).message))
      .finally(() => setLoadingMore(false));
  }, [key, fetching, loadingMore, entry.page, entry.lastPage, errorFallback]);

  const refresh = useCallback(() => {
    setFetching(true);
    setTick((value) => value + 1);
  }, []);

  const hasRows = entry.page > 0;
  return {
    items: entry.items,
    total: entry.meta?.total ?? null,
    meta: entry.meta,
    loading: !hasRows && fetching,
    revalidating: hasRows && fetching,
    loadingMore,
    error,
    hasMore: hasRows && entry.page < entry.lastPage,
    loadMore,
    refresh,
  };
}

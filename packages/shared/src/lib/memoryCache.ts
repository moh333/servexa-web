/**
 * Data already fetched in this tab, kept in memory: a screen opened again
 * shows it at once and revalidates behind it, instead of starting blank.
 * Keys say whose data it is and in which language (callers include both);
 * everything is dropped at sign-out.
 *
 * A Map rather than a data-fetching library: what the screens need is
 * "show the last answer, then refresh", which is these few lines, and the
 * bundle size is what is being saved.
 */
const store = new Map<string, unknown>();

/** Large enough for every screen's lists, small enough never to matter. */
const MAX_ENTRIES = 200;

export function memoryGet<T>(key: string | null | undefined): T | undefined {
  return key ? (store.get(key) as T | undefined) : undefined;
}

export function memorySet<T>(key: string | null | undefined, value: T): void {
  if (!key) {
    return;
  }
  // Most recently written last, so the oldest goes first when full
  store.delete(key);
  store.set(key, value);
  if (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) {
      store.delete(oldest);
    }
  }
}

export function memoryClear(): void {
  store.clear();
}

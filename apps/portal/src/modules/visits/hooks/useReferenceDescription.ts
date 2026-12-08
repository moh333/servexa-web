import { useEffect, useState } from 'react';
import { normaliseReference, useDebounce, type ReferenceDescription } from '@servexa/shared';
import { describeReference } from '../api/visits.api';

/**
 * The typed reference read by the API as the user types: its parts, its
 * problems, and the warnings for the chosen device.
 */
export function useReferenceDescription(
  reference: string,
  deviceId: number | null,
): { description: ReferenceDescription | null; checking: boolean } {
  const normalised = normaliseReference(reference);
  const debounced = useDebounce(normalised, 300);
  const [result, setResult] = useState<{ key: string; description: ReferenceDescription } | null>(null);
  const key = `${debounced}|${deviceId ?? ''}`;

  useEffect(() => {
    if (debounced === '') {
      return;
    }
    const controller = new AbortController();
    describeReference(debounced, deviceId, controller.signal)
      .then((description) => setResult({ key, description }))
      .catch(() => {
        // Aborted, or offline: the server checks again on save
      });
    return () => controller.abort();
  }, [debounced, deviceId, key]);

  if (normalised === '') {
    return { description: null, checking: false };
  }
  const current = result?.key === key && debounced === normalised ? result.description : null;
  return { description: current, checking: current === null };
}

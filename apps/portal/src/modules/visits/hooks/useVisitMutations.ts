import { useCallback, useState } from 'react';
import { apiError, type ParsedApiError } from '@servexa/shared';
import {
  createVisit,
  deleteVisit,
  skipVisit,
  updateVisit,
} from '../api/visits.api';
import type { CreatedVisit, NewVisitPayload, Visit, VisitPayload } from '../types';

export interface UseVisitMutationsResult {
  saving: boolean;
  acting: boolean;
  mutationError: ParsedApiError | null;
  clearMutationError: () => void;
  create: (payload: NewVisitPayload) => Promise<CreatedVisit>;
  update: (id: number, payload: Partial<VisitPayload>) => Promise<Visit>;
  skip: (id: number) => Promise<Visit>;
  remove: (id: number) => Promise<void>;
}

export function useVisitMutations(): UseVisitMutationsResult {
  const [saving, setSaving] = useState<boolean>(false);
  const [acting, setActing] = useState<boolean>(false);
  const [mutationError, setMutationError] = useState<ParsedApiError | null>(
    null,
  );

  const clearMutationError = useCallback(() => {
    setMutationError(null);
  }, []);

  const runSaving = useCallback(async <T,>(task: () => Promise<T>) => {
    setSaving(true);
    setMutationError(null);
    try {
      return await task();
    } catch (err: unknown) {
      setMutationError(apiError(err));
      throw err;
    } finally {
      setSaving(false);
    }
  }, []);

  const runActing = useCallback(async <T,>(task: () => Promise<T>) => {
    setActing(true);
    setMutationError(null);
    try {
      return await task();
    } catch (err: unknown) {
      setMutationError(apiError(err));
      throw err;
    } finally {
      setActing(false);
    }
  }, []);

  const create = useCallback(
    (payload: NewVisitPayload) => runSaving(() => createVisit(payload)),
    [runSaving],
  );
  const update = useCallback(
    (id: number, payload: Partial<VisitPayload>) =>
      runSaving(() => updateVisit(id, payload)),
    [runSaving],
  );
  const skip = useCallback(
    (id: number) => runActing(() => skipVisit(id)),
    [runActing],
  );
  const remove = useCallback(
    (id: number) => runActing(() => deleteVisit(id)),
    [runActing],
  );

  return {
    saving,
    acting,
    mutationError,
    clearMutationError,
    create,
    update,
    skip,
    remove,
  };
}

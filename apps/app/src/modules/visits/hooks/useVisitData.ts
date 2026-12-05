import { useEffect, useMemo } from 'react';
import { cacheSet } from '../../../offline/cache';
import type { OutboxResult } from '../../../offline/outbox';
import { useOutbox } from '../../../offline/useOutbox';
import { getLastVisit, getVisit, listAttachments, listTodayVisits, listUnscheduledVisits } from '../api/visits.api';
import type { LastVisit, UnscheduledGroup, Visit, VisitAttachment } from '../types';
import { useCachedResource, type CachedResource } from './useCachedResource';

/**
 * Today's visits. Loading them also saves each visit and its device's last
 * visit on the phone, so every visit of the day opens without signal.
 */
export function useTodayVisits(): CachedResource<Visit[]> {
  const resource = useCachedResource('today', listTodayVisits, (visits, owner) => {
    for (const visit of visits) {
      void cacheSet(owner, `visit:${visit.id}`, visit);
    }
    const deviceIds = [...new Set(visits.map((visit) => visit.device_id))];
    for (const deviceId of deviceIds) {
      getLastVisit(deviceId)
        .then((last) => cacheSet(owner, `lastVisit:${deviceId}`, last))
        .catch(() => {
          // History is a help, not a requirement
        });
    }
  });
  const { results } = useOutbox();
  const { data, fetchedAt } = resource;
  const overlaid = useMemo(() => {
    const fresher = newerVisits(results, fetchedAt);
    return data && fresher.size > 0 ? data.map((visit) => fresher.get(visit.id) ?? visit) : data;
  }, [data, fetchedAt, results]);
  return { ...resource, data: overlaid };
}

/**
 * Visits the server returned for queued work after the last fetch: shown in
 * place of the fetched copy, so a visit never flips back to its old state
 * between the outbox finishing and the next fetch.
 */
function newerVisits(results: readonly OutboxResult[], fetchedAt: number | null): Map<number, Visit> {
  const map = new Map<number, Visit>();
  for (const result of [...results].reverse()) {
    if (result.ok && result.visit && result.receivedAt > (fetchedAt ?? 0)) {
      map.set(result.visit.id, result.visit);
    }
  }
  return map;
}

/** One visit, with what the server returned for its queued work once that is sent. */
export function useVisitRecord(visitId: number | null): CachedResource<Visit> {
  const resource = useCachedResource(
    visitId ? `visit:${visitId}` : null,
    () => getVisit(visitId as number),
  );
  const { results } = useOutbox();
  const fresher = visitId ? newerVisits(results, resource.fetchedAt).get(visitId) : undefined;
  return fresher ? { ...resource, data: fresher } : resource;
}

export function useLastVisit(deviceId: number | null): CachedResource<LastVisit | null> {
  return useCachedResource(deviceId ? `lastVisit:${deviceId}` : null, () => getLastVisit(deviceId as number));
}

export function useAttachments(visitId: number | null): CachedResource<VisitAttachment[]> {
  const resource = useCachedResource(
    visitId ? `attachments:${visitId}` : null,
    () => listAttachments(visitId as number),
  );
  const { results } = useOutbox();
  const latestPhoto = results.find((result) => result.visitId === visitId && result.kind === 'photo' && result.ok);
  const { refresh } = resource;
  useEffect(() => {
    if (latestPhoto) {
      refresh();
    }
  }, [latestPhoto, refresh]);
  return resource;
}

/**
 * The engineer's visits awaiting a date, grouped by customer; kept on the
 * phone, so the list (and its phone numbers) opens without signal.
 */
export function useUnscheduledVisits(): CachedResource<{ groups: UnscheduledGroup[]; total: number }> {
  return useCachedResource('unscheduled', listUnscheduledVisits);
}

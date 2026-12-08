import axios from 'axios';
import { apiError, getTenant } from '@servexa/shared';
import {
  arriveVisit,
  completeVisit,
  getVisit,
  uploadAttachment,
} from '../modules/visits/api/visits.api';
import type { Visit, VisitReport } from '../modules/visits/types';
import { cacheSet } from './cache';
import { deleteDraft } from './drafts';
import { idbAllByIndex, idbDelete, idbGet, idbPut } from './idb';
import {
  failureOutcome,
  newIdempotencyKey,
  nextToSend,
  type OutboxKind,
  type OutboxState,
} from './outboxPolicy';

/**
 * Work done on the phone that the server has not confirmed yet: arrivals,
 * photos and finished reports. Everything goes through here, online or not,
 * so there is one path: queue it, then send in order whenever the network
 * allows. Nothing is removed until the server accepts it, or the engineer
 * removes it themselves.
 */

export interface OutboxItem {
  seq: number;
  /** tenant:userId, so one phone shared by two engineers keeps work apart. */
  owner: string;
  visitId: number;
  kind: OutboxKind;
  state: OutboxState;
  idempotencyKey: string;
  createdAt: string;
  attempts: number;
  /** Why the server refused it, in the server's words. */
  error: string | null;
  arrivedAt?: string;
  report?: VisitReport;
  completedAt?: string;
  /** With a report: close the visit's request (true), keep it open (false), or the type's default (absent). */
  closeRequest?: boolean;
  photo?: { blob: Blob; name: string };
}

export interface OutboxResult {
  id: number;
  visitId: number;
  kind: OutboxKind;
  ok: boolean;
  message: string | null;
  /** The visit as the server returned it, for an accepted arrival or report. */
  visit?: Visit;
  receivedAt: number;
}

export interface OutboxSnapshot {
  items: OutboxItem[];
  /** Upload progress by item seq, 0–1, for photos being sent. */
  progress: ReadonlyMap<number, number>;
  sending: boolean;
  /** What happened to each item sent since the app opened, newest first. */
  results: OutboxResult[];
}

type Listener = (snapshot: OutboxSnapshot) => void;

let owner: string | null = null;
let items: OutboxItem[] = [];
let progress = new Map<number, number>();
let results: OutboxResult[] = [];
let sending = false;
let resultId = 0;
const listeners = new Set<Listener>();

function snapshot(): OutboxSnapshot {
  return { items, progress, sending, results };
}

function emit(): void {
  const current = snapshot();
  for (const listener of listeners) {
    listener(current);
  }
}

export function subscribeOutbox(listener: Listener): () => void {
  listeners.add(listener);
  listener(snapshot());
  return () => listeners.delete(listener);
}

export function outboxOwnerFor(userId: number): string {
  return `${getTenant() ?? ''}:${userId}`;
}

async function reload(): Promise<void> {
  items = owner ? await idbAllByIndex<OutboxItem>('outbox', 'owner', owner) : [];
  items.sort((a, b) => a.seq - b.seq);
  emit();
}

/** Called when the signed-in user changes; starts sending their work. */
export async function setOutboxOwner(next: string | null): Promise<void> {
  owner = next;
  results = [];
  progress = new Map();
  await reload();
  void flushOutbox();
}

async function enqueue(entry: Omit<OutboxItem, 'seq' | 'owner' | 'state' | 'attempts' | 'error' | 'createdAt' | 'idempotencyKey'>): Promise<void> {
  if (!owner) {
    throw new Error('No signed-in user');
  }
  const draft: Omit<OutboxItem, 'seq'> = {
    ...entry,
    owner,
    state: 'pending',
    attempts: 0,
    error: null,
    createdAt: new Date().toISOString(),
    idempotencyKey: newIdempotencyKey(entry.kind, entry.visitId),
  };
  await idbPut('outbox', draft);
  await reload();
  void flushOutbox();
}

export function queueArrival(visitId: number): Promise<void> {
  return enqueue({ visitId, kind: 'arrive', arrivedAt: new Date().toISOString() });
}

export function queuePhoto(visitId: number, blob: Blob, name: string): Promise<void> {
  return enqueue({ visitId, kind: 'photo', photo: { blob, name } });
}

export function queueCompletion(visitId: number, report: VisitReport, closeRequest?: boolean): Promise<void> {
  return enqueue({
    visitId,
    kind: 'complete',
    report,
    completedAt: new Date().toISOString(),
    ...(closeRequest === undefined ? {} : { closeRequest }),
  });
}

/**
 * Send a refused item again; a refused report is resent with the draft as
 * it is now, so the engineer can fix what the server objected to.
 */
export async function retryOutboxItem(seq: number, report?: VisitReport): Promise<void> {
  const stored = await idbGet<OutboxItem>('outbox', seq);
  if (!stored) {
    return;
  }
  await idbPut('outbox', { ...stored, state: 'pending', error: null, ...(report ? { report } : {}) });
  await reload();
  void flushOutbox();
}

/** Only on the engineer's say-so: a photo they chose to drop. */
export async function removeOutboxItem(seq: number): Promise<void> {
  await idbDelete('outbox', seq);
  progress.delete(seq);
  await reload();
}

function record(item: OutboxItem, ok: boolean, message: string | null, visit?: Visit): void {
  resultId += 1;
  results = [
    { id: resultId, visitId: item.visitId, kind: item.kind, ok, message, visit, receivedAt: Date.now() },
    ...results,
  ].slice(0, 20);
}

async function rememberVisit(visit: Visit): Promise<void> {
  if (owner) {
    await cacheSet(owner, `visit:${visit.id}`, visit);
  }
}

/**
 * An arrival the server refuses because the visit is no longer scheduled may
 * be our own earlier request whose answer was lost: if the visit shows an
 * arrival, it was.
 */
async function arrivalAlreadyRecorded(visitId: number): Promise<Visit | null> {
  try {
    const visit = await getVisit(visitId);
    return visit.status !== 'scheduled' && visit.arrived_at ? visit : null;
  } catch {
    return null;
  }
}

/** Sends one item; returns the visit as the server now has it, when it says. */
async function send(item: OutboxItem): Promise<Visit | undefined> {
  if (item.kind === 'arrive') {
    let visit: Visit;
    try {
      visit = await arriveVisit(item.visitId, item.arrivedAt ?? item.createdAt);
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      const recorded = status === 422 ? await arrivalAlreadyRecorded(item.visitId) : null;
      if (!recorded) {
        throw err;
      }
      visit = recorded;
    }
    await rememberVisit(visit);
    return visit;
  }
  if (item.kind === 'photo' && item.photo) {
    await uploadAttachment(item.visitId, item.photo.blob, item.photo.name, item.idempotencyKey, (fraction) => {
      progress = new Map(progress).set(item.seq, fraction);
      emit();
    });
    return undefined;
  }
  if (item.kind === 'complete' && item.report) {
    const visit = await completeVisit(item.visitId, item.report, item.completedAt ?? item.createdAt, item.idempotencyKey, item.closeRequest);
    await rememberVisit(visit);
    if (owner) {
      // The report is on the server now; the draft has done its job
      await deleteDraft(owner, item.visitId);
    }
    return visit;
  }
  return undefined;
}

let flushing: Promise<void> | null = null;

/** Send what can be sent, in order. Safe to call any time. */
export function flushOutbox(): Promise<void> {
  if (!flushing) {
    flushing = runFlush().finally(() => {
      flushing = null;
    });
  }
  return flushing;
}

async function runFlush(): Promise<void> {
  if (!owner || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return;
  }
  sending = true;
  emit();
  try {
    for (;;) {
      const item = nextToSend(items);
      if (!item) {
        break;
      }
      try {
        const visit = await send(item);
        await idbDelete('outbox', item.seq);
        progress.delete(item.seq);
        record(item, true, null, visit);
        await reload();
      } catch (err) {
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        progress.delete(item.seq);
        if (failureOutcome(status) === 'retry') {
          // No signal or a server hiccup: everything waits, in order, for the next try
          await idbPut('outbox', { ...item, attempts: item.attempts + 1 });
          await reload();
          break;
        }
        const message = apiError(err).message;
        await idbPut('outbox', { ...item, state: 'rejected', attempts: item.attempts + 1, error: message });
        record(item, false, message);
        await reload();
      }
    }
  } finally {
    sending = false;
    emit();
  }
}

let started = false;

/** Retry when the connection comes back, when the app returns to the foreground, and every 30 s while work is waiting. */
export function startOutboxSync(): void {
  if (started || typeof window === 'undefined') {
    return;
  }
  started = true;
  window.addEventListener('online', () => void flushOutbox());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void flushOutbox();
    }
  });
  window.setInterval(() => {
    if (items.some((item) => item.state === 'pending')) {
      void flushOutbox();
    }
  }, 30_000);
}

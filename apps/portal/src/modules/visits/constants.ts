import { JOB_TYPES } from '@servexa/shared';
import type { VisitStatusValue, VisitTypeValue } from './types';

export const VISIT_STATUSES: readonly VisitStatusValue[] = [
  'unscheduled',
  'scheduled',
  'in_progress',
  'completed',
  'skipped',
];

export const VISIT_TYPES: readonly VisitTypeValue[] = JOB_TYPES;

/** Matches the API's bulk scheduling limit. */
export const BULK_MAX_DEVICES = 50;

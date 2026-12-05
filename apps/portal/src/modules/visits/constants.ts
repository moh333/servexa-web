import type { VisitStatusValue, VisitTypeValue } from './types';

export const VISIT_STATUSES: readonly VisitStatusValue[] = [
  'unscheduled',
  'scheduled',
  'in_progress',
  'completed',
  'skipped',
];

export const VISIT_TYPES: readonly VisitTypeValue[] = [
  'preventive',
  'corrective',
  'installation',
  'warranty_followup',
];

/** Matches the API's bulk scheduling limit. */
export const BULK_MAX_DEVICES = 50;

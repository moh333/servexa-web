import type { CoverageType } from '@servexa/shared';

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export type VisitStatusValue =
  | 'unscheduled'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'skipped';

export type VisitTypeValue =
  | 'preventive'
  | 'corrective'
  | 'installation'
  | 'warranty_followup';

export interface VisitDeviceSummary {
  id: number;
  customer_id: number;
  name: string;
  serial_number: string | null;
  model: string | null;
  category: string;
  category_label: string;
  status: string;
  status_label: string;
}

export interface VisitCustomerSummary {
  id: number;
  code: string | null;
  name: string;
  city: string;
  governorate: string | null;
}

export interface VisitContractSummary {
  id: number;
  reference: string;
  coverage_type: CoverageType;
  coverage_type_label: string;
  certificate_number: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  status_label: string;
}

export interface Visit {
  id: number;
  device_id: number;
  device: VisitDeviceSummary | null;
  customer: VisitCustomerSummary | null;
  contract_id: number | null;
  contract: VisitContractSummary | null;
  engineer_id: number;
  engineer_name: string | null;
  type: VisitTypeValue;
  type_label: string;
  title: string | null;
  /** Null while the visit awaits scheduling. */
  scheduled_at: string | null;
  due_month?: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  duration_minutes: number | null;
  attachments_count: number;
  status: VisitStatusValue;
  status_label: string;
  findings: string | null;
  actions_taken: string | null;
  parts_used: string | null;
  customer_signature: string | null;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface PaginatedVisitsResponse {
  data: Visit[];
  meta: PaginationMeta;
}

export interface VisitResponse {
  data: Visit;
}

export interface VisitPayload {
  device_id: number;
  engineer_id: number;
  type: VisitTypeValue;
  /** UTC ISO timestamp. */
  scheduled_at: string;
  title: string | null;
  notes: string | null;
}

export interface BulkVisitPayload {
  engineer_id: number;
  type: VisitTypeValue;
  device_ids: number[];
  /** UTC ISO timestamp of the first visit. */
  scheduled_at: string;
  interval_minutes: number;
  title: string | null;
}

/** A lean row from the calendar and board endpoints. */
export interface ScheduleVisit {
  id: number;
  engineer_id: number;
  engineer_name: string | null;
  device_id: number;
  device_name: string | null;
  device_serial_number: string | null;
  customer_id: number | null;
  customer_name: string | null;
  title: string | null;
  type: VisitTypeValue;
  type_label: string | null;
  status: VisitStatusValue;
  status_label: string | null;
  scheduled_at: string;
  arrived_at: string | null;
  completed_at: string | null;
}

export interface EngineerOption {
  id: number;
  name: string;
}

export interface BoardColumn {
  engineer: EngineerOption;
  visits: ScheduleVisit[];
}

export interface VisitAttachment {
  id: number;
  visit_id: number;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by: number;
  uploaded_by_name: string | null;
  can_delete: boolean;
  created_at: string | null;
}

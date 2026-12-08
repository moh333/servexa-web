import type {
  AreaCode,
  CoverageType,
  JobType,
  ReferenceWarning,
  ServiceRequestStatus,
} from '@servexa/shared';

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

/** A visit's type is its request's. */
export type VisitTypeValue = JobType;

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
  reference: string | null;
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
  request_id: number;
  visit_number: number;
  /** The request's reference plus the visit number; null for a request without one. */
  reference: string | null;
  request: VisitRequestSummary | null;
  /** On GET /visits/{id}: the request's earlier visits, in order. */
  earlier_visits?: EarlierVisit[];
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

export interface VisitRequestSummary {
  id: number;
  reference: string | null;
  type: JobType;
  type_label: string;
  status: ServiceRequestStatus;
  status_label: string;
  opened_on: string;
  area_code: AreaCode | null;
}

export interface EarlierVisit {
  id: number;
  visit_number: number;
  reference: string | null;
  status: VisitStatusValue;
  status_label: string;
  scheduled_at: string | null;
  completed_at: string | null;
  engineer_name: string | null;
  findings: string | null;
  actions_taken: string | null;
  parts_used: string | null;
}

/** Editing a visit: its request, and so its type, stay. */
export interface VisitPayload {
  device_id: number;
  engineer_id: number;
  /** UTC ISO timestamp. */
  scheduled_at: string;
  title: string | null;
  notes: string | null;
}

/** A new visit joins an open request (a follow-up) or opens one from a typed reference. */
export type NewVisitPayload = VisitPayload &
  ({ request_id: number; reference?: never } | { reference: string | null; request_id?: never });

export interface CreatedVisit {
  visit: Visit;
  warnings: ReferenceWarning[];
}

/** One of the device's open requests, as the follow-up question lists them. */
export interface ServiceRequest {
  id: number;
  reference: string | null;
  type: JobType;
  type_letter: string;
  type_label: string;
  opened_on: string;
  area_code: AreaCode | null;
  area_label: string | null;
  sequence: number | null;
  imported_visit_number: number | null;
  status: ServiceRequestStatus;
  status_label: string;
  closed_at: string | null;
  visits_count: number;
  customer: { id: number; name: string; area_code: AreaCode | null; governorate: string | null } | null;
  device: { id: number; name: string; serial_number: string | null; model: string | null } | null;
  contract: { id: number; reference: string | null; certificate_number: string | null } | null;
  visits?: ServiceRequestVisit[];
  created_at: string | null;
  updated_at: string | null;
}

export interface ServiceRequestVisit {
  id: number;
  visit_number: number;
  reference: string | null;
  status: VisitStatusValue;
  status_label: string;
  scheduled_at: string | null;
  due_month: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  engineer_id: number;
  engineer_name: string | null;
  findings: string | null;
  actions_taken: string | null;
  parts_used: string | null;
  attachments_count: number;
}

export interface PaginatedServiceRequestsResponse {
  data: ServiceRequest[];
  meta: PaginationMeta;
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
  reference: string | null;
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

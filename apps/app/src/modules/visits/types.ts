import type { CoverageType } from '@servexa/shared';
import type { ApiMeta } from '@servexa/shared';

export type VisitType =
  | 'preventive'
  | 'corrective'
  | 'installation'
  | 'warranty_followup';

export type VisitStatus = 'unscheduled' | 'scheduled' | 'in_progress' | 'completed' | 'skipped';

export interface VisitDeviceSummary {
  id: number;
  customer_id?: number;
  name: string;
  serial_number: string | null;
  model?: string | null;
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
  governorate?: string | null;
  phone?: string | null;
  address?: string | null;
}

export interface VisitContractSummary {
  id: number;
  reference: string;
  coverage_type: CoverageType;
  coverage_type_label: string;
  certificate_number: string | null;
  starts_at: string;
  ends_at: string;
  /** Instructions that come with the coverage, such as spare parts being included. */
  coverage_notes?: string | null;
  status: string;
  status_label: string;
}

export interface VisitEngineerSummary {
  id: number;
  name: string;
  email: string;
  role: string;
  role_label: string;
}

export interface Visit {
  id: number;
  device_id: number;
  device: VisitDeviceSummary | null;
  customer?: VisitCustomerSummary | null;
  contract_id?: number | null;
  contract?: VisitContractSummary | null;
  engineer_id: number;
  engineer_name?: string | null;
  engineer: VisitEngineerSummary | null;
  type: VisitType;
  type_label: string;
  title: string | null;
  /** Null while the visit awaits scheduling. */
  scheduled_at: string | null;
  due_month?: string | null;
  arrived_at?: string | null;
  completed_at: string | null;
  duration_minutes?: number | null;
  attachments_count?: number;
  status: VisitStatus;
  status_label: string;
  findings: string | null;
  actions_taken: string | null;
  parts_used: string | null;
  customer_signature: string | null;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface VisitPaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  locale?: 'ar' | 'en';
}

export interface PaginatedVisitsResponse {
  data: Visit[];
  meta: VisitPaginationMeta;
}

export interface TodayVisitsResponse {
  data: Visit[];
  meta?: ApiMeta;
}

export interface VisitResponse {
  data: Visit;
  meta?: ApiMeta;
}

export interface VisitPayload {
  device_id: number;
  contract_id?: number | null;
  engineer_id: number;
  type: VisitType;
  title: string | null;
  scheduled_at: string;
  completed_at?: string | null;
  status?: VisitStatus;
  findings?: string | null;
  actions_taken?: string | null;
  parts_used?: string | null;
  customer_signature?: string | null;
  notes: string | null;
}

/** What the engineer writes on site. */
export interface VisitReport {
  findings: string;
  actions_taken: string;
  parts_used: string;
  customer_signature: string;
}

export interface VisitAttachment {
  id: number;
  visit_id: number;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  uploaded_by?: number;
  uploaded_by_name?: string | null;
  can_delete?: boolean;
  created_at?: string;
}

/** The device's last completed visit: what was found and done. */
export interface LastVisit {
  id: number;
  type: VisitType;
  type_label: string;
  completed_at: string | null;
  engineer_name: string | null;
  findings: string | null;
  actions_taken: string | null;
  parts_used: string | null;
}

/** A visit awaiting a date, as the engineer's list shows it. */
export interface UnscheduledVisit {
  id: number;
  type: VisitType;
  /** YYYY-MM: the month the work is due. */
  due_month: string | null;
  device: { id: number; name: string | null; serial_number: string | null };
  contract: { id: number; reference: string } | null;
}

/** One customer's visits awaiting a date: one call, one trip. */
export interface UnscheduledGroup {
  customer: { id: number | null; name: string | null; phone: string | null; city: string | null };
  visits: UnscheduledVisit[];
}

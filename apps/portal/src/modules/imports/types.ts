export type ImportRowStatus = 'valid' | 'duplicate' | 'invalid' | 'conflict' | 'skipped';

export type EntityAction = 'new' | 'existing' | 'conflict' | 'duplicate' | null;

export interface CustomerRef {
  id: number;
  name: string | null;
  code: string | null;
}

export interface ImportRow {
  row_number: number;
  status: ImportRowStatus;
  customer: {
    action: EntityAction;
    id: number | null;
    name: string | null;
    code: string | null;
    candidates: CustomerRef[];
    created?: boolean;
  };
  device: {
    action: EntityAction;
    id: number | null;
    serial_number: string | null;
    model: string | null;
    owner: CustomerRef | null;
    created?: boolean;
    /** No serial: nothing to match on, so the row creates a device of its own. */
    without_serial?: boolean;
  };
  contract: {
    action: EntityAction;
    id: number | null;
    reference: string | null;
    coverage_type: string | null;
    coverage_type_label: string | null;
    certificate_number: string | null;
    starts_at: string | null;
    ends_at: string | null;
    created?: boolean;
  };
  values: {
    phone: string | null;
    address: string | null;
    governorate: string | null;
    city: string | null;
    notes: string | null;
    coverage: string | null;
  };
  errors: string[];
  /** By position beside errors: the existing contract an error names, to link to. */
  error_contracts?: Array<{ id: number; reference: string } | null>;
  warnings: string[];
  /** The month's periodic visit for this row's device, when visits were asked for. */
  visit?: { action: 'new' | 'exists'; id: number | null; label: string } | null;
}

export interface ImportSummary {
  rows_total: number;
  rows_valid: number;
  rows_importable: number;
  rows_duplicate: number;
  rows_invalid: number;
  rows_conflict: number;
  rows_skipped: number;
  customers_new: number;
  customers_existing: number;
  devices_new: number;
  devices_existing: number;
  /** New devices with no serial: created again on every import of the same sheet. */
  devices_without_serial?: number;
  contracts_new: number;
  contracts_duplicate: number;
  customers_created?: number;
  devices_created?: number;
  contracts_created?: number;
  visits_new?: number;
  visits_existing?: number;
  visits_created?: number;
  visits_engineer?: { id: number; name: string } | null;
}

/** The month's visits in a preview: for whom, how many new, how many already there. */
export interface ImportVisitsPlan {
  engineer: { id: number; name: string };
  month: string;
  new: number;
  existing: number;
}

/** The choice on the preview step; off unless the manager turns it on. */
export interface VisitsChoice {
  enabled: boolean;
  engineer_id: number | null;
}

export interface ImportAnalysis {
  analysis_id: string;
  filename: string;
  period_month: string;
  expires_at: string;
  summary: ImportSummary;
  visits: ImportVisitsPlan | null;
  unknown_columns: string[];
  rows: ImportRow[];
}

export interface RowOverride {
  row_number: number;
  skip?: boolean;
  customer_id?: number;
}

export interface RevertBlocker {
  reason: 'dependency' | 'visits' | 'edited' | 'started';
  entity: 'customer' | 'device' | 'contract' | 'visit';
  id: number;
  label: string;
  import: { id: number; filename: string } | null;
  message: string;
}

export interface ImportRecord {
  id: number;
  filename: string;
  period_month: string;
  status: 'committed' | 'reverted';
  status_label: string;
  uploaded_by: { id: number; name: string | null };
  created_at: string | null;
  reverted_at: string | null;
  reverted_by?: { id: number; name: string | null } | null;
  summary: ImportSummary;
  unknown_columns: string[];
  /** service_requests: one closed request per device for each Request No. in the sheet. */
  created_ids: { customers: number[]; devices: number[]; contracts: number[]; visits?: number[]; service_requests?: number[] };
  can_revert: boolean;
  revert_blockers?: RevertBlocker[];
  rows?: ImportRow[];
}

export interface PaginatedImports {
  data: ImportRecord[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

/** The extra fields a rejected request carries, beside the message. */
export interface ImportRejection {
  missing_columns?: string[];
  /** The same columns as field keys, e.g. serial_number. */
  missing_fields?: string[];
  unknown_columns?: string[];
  conflict_rows?: number[];
  failed_row?: { row_number: number; reason: string };
  blockers?: RevertBlocker[];
}

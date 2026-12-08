import type { AreaCode, CoverageType } from '@servexa/shared';
export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}


export interface Customer {
  id: number;
  code: string | null;
  name: string;
  city: string;
  governorate: string | null;
  /** One of the 27 governorates; null when the governorate text matched none. */
  area_code: AreaCode | null;
  address: string | null;
  phone: string | null;
  active_contracts_count: number;
  devices_count: number;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CustomerPayload {
  code: string | null;
  name: string;
  city: string;
  /** Chosen from the 27; the server names the governorate after it. */
  area_code: AreaCode | null;
  /** Only to keep a governorate that matched none of the 27. */
  governorate: string | null;
  address: string | null;
  phone: string | null;
}

export interface CustomerResponse {
  data: Customer;
}

export interface PaginatedCustomersResponse {
  data: Customer[];
  meta: PaginationMeta;
}

export interface CustomerDropdownResponse {
  data: Customer[];
}

export interface CustomerTabContract {
  id: number;
  customer_id: number;
  reference: string | null;
  coverage_type: CoverageType;
  coverage_type_label: string;
  certificate_number: string | null;
  starts_at: string | null;
  ends_at: string | null;
  warranty_days_remaining: number | null;
  value: string | null;
  coverage_notes: string | null;
  status: string;
  status_label: string;
  device_ids: number[];
}

export interface CustomerTabDevice {
  id: number;
  customer_id: number;
  serial_number: string | null;
  name: string;
  model: string | null;
  manufacturer: string | null;
  category: string;
  category_label: string;
  installed_at: string | null;
  warranty_ends_at: string | null;
  warranty_days_remaining: number | null;
  status: string;
  status_label: string;
  active_contract: {
    id: number;
    reference: string | null;
    coverage_type: CoverageType;
    coverage_type_label: string;
    certificate_number: string | null;
    starts_at: string;
    ends_at: string;
    status: string;
    status_label: string;
  } | null;
}

export interface CustomerTabVisit {
  id: number;
  device_id: number;
  device: {
    id: number;
    name: string;
    serial_number: string | null;
    model: string | null;
  } | null;
  contract_id: number | null;
  engineer_id: number | null;
  engineer_name: string | null;
  type: string;
  type_label: string;
  title: string;
  scheduled_at: string | null;
  completed_at: string | null;
  status: string;
  status_label: string;
}

export interface PaginatedTabResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

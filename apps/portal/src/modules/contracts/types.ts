import type { ReferenceParts } from '@servexa/shared';
import type { CoverageType } from '@servexa/shared';
export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}


export type ContractStatusValue = 'active' | 'expired' | 'cancelled';

export interface ContractCustomerSummary {
  id: number;
  code: string | null;
  name: string;
  city: string;
  governorate: string | null;
}

export interface Contract {
  id: number;
  customer_id: number;
  customer: ContractCustomerSummary | null;
  reference: string;
  /** The reference read as its parts; null when it does not follow the format. */
  reference_parts?: ReferenceParts | null;
  coverage_type: CoverageType;
  coverage_type_label: string;
  certificate_number: string | null;
  starts_at: string;
  ends_at: string;
  warranty_days_remaining: number | null;
  value: string | null;
  coverage_notes: string | null;
  status: ContractStatusValue | string;
  status_label: string;
  device_ids: number[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ContractPayload {
  customer_id: number;
  reference: string;
  coverage_type: CoverageType;
  certificate_number: string | null;
  starts_at: string;
  ends_at: string;
  value?: number | string | null;
  coverage_notes?: string | null;
  status?: ContractStatusValue;
  device_ids?: number[];
}

export interface ContractCoveredDevice {
  id: number;
  name: string;
  serial_number: string | null;
  category: string;
  category_label: string;
  status: string;
  status_label: string;
}

export interface AvailableCustomerDevice {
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

export interface ContractResponse {
  data: Contract;
}

export interface PaginatedContractsResponse {
  data: Contract[];
  meta: PaginationMeta;
}

export interface ContractDevicesResponse {
  data: ContractCoveredDevice[];
  message?: string;
}

export interface AvailableCustomerDevicesResponse {
  data: AvailableCustomerDevice[];
  meta: PaginationMeta;
}

/** A contract that already covers a device on some of the requested dates. */
export interface ContractDateConflict {
  device_id: number;
  serial_number: string | null;
  contract_id: number;
  reference: string;
  starts_at: string;
  ends_at: string;
}

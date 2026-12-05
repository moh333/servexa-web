import type { ReferenceParts } from '@servexa/shared';
import type { CoverageType } from '@servexa/shared';
import type { ApiMeta } from '@servexa/shared';

export type ContractStatus = 'active' | 'expired' | 'cancelled';

export interface ContractCustomerSummary {
  id: number;
  code: string | null;
  name: string;
  city: string;
  governorate?: string | null;
}

export interface ContractDeviceSummary {
  id: number;
  name: string;
  serial_number: string;
  category: string;
  category_label: string;
  status: string;
  status_label: string;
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
  warranty_days_remaining?: number | null;
  value: string | number | null;
  coverage_notes: string | null;
  status: ContractStatus;
  status_label: string;
  device_ids: number[];
  created_at?: string;
  updated_at?: string;
}

export interface ContractPaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  locale?: 'ar' | 'en';
}

export interface PaginatedContractsResponse {
  data: Contract[];
  meta: ContractPaginationMeta;
}

export interface ContractResponse {
  data: Contract;
  meta?: ApiMeta;
}

export interface ContractDevicesResponse {
  data: ContractDeviceSummary[];
  message?: string;
  meta?: ApiMeta;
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
  status?: ContractStatus;
  device_ids?: number[];
}

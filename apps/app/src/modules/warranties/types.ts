import type { CoverageType } from '@servexa/shared';
import type { ApiMeta } from '@servexa/shared';

export type WarrantySegment = 'expired' | 'expiring' | 'active';

/**
 * One contract's devices, optionally only some of them: where a warranty
 * notification sends the engineer who last visited them.
 */
export interface WarrantyContractFilter {
  contractId: number;
  deviceIds: number[];
}

export type WarrantyUrgencyTone = 'danger' | 'warning' | 'neutral';

export interface WarrantyCustomerSummary {
  id: number;
  code?: string | null;
  name: string;
  city: string;
  governorate?: string | null;
}

export interface WarrantyActiveContract {
  id: number;
  reference: string | null;
  coverage_type: CoverageType;
  coverage_type_label: string;
  certificate_number: string | null;
  starts_at: string;
  ends_at: string;
  coverage_notes?: string | null;
  status: string;
  status_label: string;
}

export interface WarrantyDevice {
  id: number;
  customer_id: number;
  customer: WarrantyCustomerSummary | null;
  active_contract: WarrantyActiveContract | null;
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
}

export interface WarrantyPaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  locale?: 'ar' | 'en';
  /** Days ahead a contract counts as expiring: the tenant's setting. */
  contract_alert_days?: number;
}

export interface PaginatedWarrantyDevicesResponse {
  data: WarrantyDevice[];
  meta: WarrantyPaginationMeta;
}

export interface WarrantySummaryCounts {
  expired: number;
  expiring_30: number;
  active: number;
  /** Never under a contract: with the three above, every device the caller's list covers. */
  without_contract?: number;
  devices_without_active_contract?: number;
}

export interface WarrantySummaryResponse {
  data: WarrantySummaryCounts;
  meta?: ApiMeta;
}

import type { CoverageType } from '@servexa/shared';
import type { ApiMeta } from '@servexa/shared';

export type DeviceCategory =
  | 'ct_scan'
  | 'ultrasound'
  | 'xray'
  | 'mri'
  | 'other';

export type DeviceStatus = 'active' | 'under_maintenance' | 'retired';

export interface CustomerSummary {
  id: number;
  code: string | null;
  name: string;
  city: string;
  governorate?: string | null;
}

export interface CustomerOption {
  id: number;
  code?: string | null;
  name: string;
  city: string;
  governorate?: string | null;
  address?: string | null;
  phone?: string | null;
}

export interface ActiveContractSummary {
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

export interface Device {
  id: number;
  customer_id: number;
  customer: CustomerSummary | null;
  active_contract: ActiveContractSummary | null;
  serial_number: string | null;
  name: string;
  model: string | null;
  manufacturer: string | null;
  category: DeviceCategory;
  category_label: string;
  installed_at: string | null;
  warranty_ends_at: string | null;
  warranty_days_remaining?: number | null;
  status: DeviceStatus;
  status_label: string;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  locale?: 'ar' | 'en';
}

export interface PaginatedDevicesResponse {
  data: Device[];
  meta: PaginationMeta;
}

export interface DeviceResponse {
  data: Device;
  meta?: ApiMeta;
}

export interface CustomersDropdownResponse {
  data: CustomerOption[];
  meta?: ApiMeta;
}

export interface DeviceFiltersState {
  customer_id: string;
  category: DeviceCategory | '';
  status: DeviceStatus | '';
  search: string;
  warranty?: 'expiring' | '';
}

export interface DevicePayload {
  customer_id: number;
  serial_number: string | null;
  name: string;
  model: string | null;
  manufacturer: string | null;
  category: DeviceCategory;
  installed_at: string | null;
  status: DeviceStatus;
  notes?: string | null;
}

import type { CoverageType } from '@servexa/shared';
export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export type DeviceCategoryValue =
  | 'ct_scan'
  | 'ultrasound'
  | 'xray'
  | 'mri'
  | 'other';

export type DeviceStatusValue = 'active' | 'under_maintenance' | 'retired';

/** none: not covered today; uncontracted: never under any contract. */
export type DeviceWarrantyFilter =
  | 'expiring'
  | 'expired'
  | 'active'
  | 'none'
  | 'uncontracted';

export interface DeviceCustomerSummary {
  id: number;
  code: string | null;
  name: string;
  city: string;
  governorate: string | null;
}

export interface DeviceActiveContract {
  id: number;
  reference: string | null;
  coverage_type: CoverageType;
  coverage_type_label: string;
  certificate_number: string | null;
  starts_at: string;
  ends_at: string;
  coverage_notes: string | null;
  status: string;
  status_label: string;
}

export interface Device {
  id: number;
  customer_id: number;
  customer: DeviceCustomerSummary | null;
  active_contract: DeviceActiveContract | null;
  /** List only: the latest non-cancelled contract, current or expired. */
  latest_contract?: { id: number; reference: string | null } | null;
  serial_number: string | null;
  name: string;
  model: string | null;
  manufacturer: string | null;
  category: DeviceCategoryValue | string;
  category_label: string;
  installed_at: string | null;
  warranty_ends_at: string | null;
  warranty_days_remaining: number | null;
  status: DeviceStatusValue | string;
  status_label: string;
  notes: string | null;
}

export interface DevicePayload {
  customer_id: number;
  serial_number: string | null;
  name: string;
  model: string | null;
  manufacturer: string | null;
  category: DeviceCategoryValue;
  installed_at: string | null;
  status: DeviceStatusValue;
  notes: string | null;
}

export interface DeviceContractHistoryItem {
  id: number;
  reference: string | null;
  coverage_type: CoverageType;
  coverage_type_label: string;
  certificate_number: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  status_label: string;
  attached_at: string | null;
}

export interface DeviceWarrantySummary {
  expired: number;
  expiring_30: number;
  active: number;
  devices_without_active_contract: number;
  /** Never under any contract; with expired, expiring_30 and active, covers every device. */
  without_contract: number;
}

export interface DeviceVisit {
  id: number;
  title: string;
  type: string;
  type_label: string;
  engineer_name: string | null;
  scheduled_at: string | null;
  completed_at: string | null;
  status: string;
  status_label: string;
}

export interface PaginatedDevicesResponse {
  data: Device[];
  meta: PaginationMeta & { contract_alert_days?: number };
}

export interface DeviceResponse {
  data: Device;
}

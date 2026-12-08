export interface DashboardToday {
  visits_total: number;
  visits_scheduled: number;
  visits_in_progress: number;
  visits_completed: number;
  visits_skipped: number;
  engineers_working: number;
  engineers_idle: number;
}

export interface DashboardAtRisk {
  contracts_expiring_30: number;
  contracts_expired_uncovered: number;
  devices_without_active_contract: number;
  visits_overdue: number;
}

export interface DashboardActivity {
  visits_last_30_days: number;
  visits_completed_last_30_days: number;
  completion_rate: number | null;
  avg_duration_minutes: number | null;
  repair_ratio: number | null;
  /** Mean visits per repair request closed in the last 30 days; null with none closed. */
  repair_visits_per_request: number | null;
}

export interface TrendWeek {
  /** Monday, YYYY-MM-DD. */
  week_start: string;
  periodic_maintenance: number;
  repair: number;
  other: number;
}

export interface PortalDashboardData {
  today: DashboardToday;
  at_risk: DashboardAtRisk;
  activity: DashboardActivity;
  trend: { weeks: TrendWeek[] };
}

export interface PortalDashboardMeta {
  locale: string;
  timezone: string;
  /** The application's today, YYYY-MM-DD: the day the figures describe. */
  today: string;
  /** The tenant's contract alert window, in days: what "expiring" means. */
  contract_alert_days: number;
}

export interface AttentionContract {
  id: number;
  reference: string | null;
  /** The reference, else the certificate number, else #id. */
  label: string;
  customer_id: number;
  customer_name: string | null;
  coverage_type: string;
  coverage_type_label: string;
  ends_at: string;
  days_remaining: number;
}

export interface AttentionDevice {
  id: number;
  name: string;
  serial_number: string | null;
  category: string;
  category_label: string;
  customer_id: number;
  customer_name: string | null;
}

export interface AttentionVisit {
  id: number;
  title: string | null;
  type: string;
  type_label: string;
  scheduled_at: string;
  days_overdue: number;
  engineer_id: number;
  engineer_name: string | null;
  device_id: number;
  device_name: string | null;
  device_serial_number: string | null;
  customer_id: number | null;
  customer_name: string | null;
}

export interface DashboardAttention {
  visits_overdue: AttentionVisit[];
  contracts_expired_uncovered: AttentionContract[];
  contracts_expiring_30: AttentionContract[];
  devices_without_active_contract: AttentionDevice[];
}

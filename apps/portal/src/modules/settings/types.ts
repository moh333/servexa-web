export type TenantLocale = 'ar' | 'en';

/**
 * The tenant's settings as the API returns them. Company contact details are
 * only returned to users who can manage settings.
 */
export interface TenantSettings {
  timezone: string;
  company_name: string | null;
  company_phone?: string | null;
  company_email?: string | null;
  company_address?: string | null;
  default_locale: TenantLocale;
  week_starts_on: number;
  visit_reminder_days: number;
  contract_alert_days: number;
  engineer_alert_days: number;
  /** Public branding; null where nothing was uploaded. */
  logo_url?: string | null;
  logo_dark_url?: string | null;
  can_update: boolean;
}

export interface TenantSettingsResponse {
  data: TenantSettings;
  message?: string;
}

export interface TenantSettingsPayload {
  timezone: string;
  company_name: string | null;
  company_phone: string | null;
  company_email: string | null;
  company_address: string | null;
  default_locale: TenantLocale;
  week_starts_on: number;
  visit_reminder_days: number | null;
  contract_alert_days: number | null;
  engineer_alert_days: number | null;
}

export interface TimezoneOption {
  id: string;
  /** Offset from UTC right now, in minutes. */
  offset_minutes: number;
}

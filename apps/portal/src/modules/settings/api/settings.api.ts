import { client } from '@servexa/shared';
import type {
  TenantSettings,
  TenantSettingsPayload,
  TenantSettingsResponse,
  TimezoneOption,
} from '../types';

export async function getSettings(): Promise<TenantSettings> {
  const response = await client.get<TenantSettingsResponse>('/settings');
  return response.data.data;
}

export async function updateSettings(
  payload: TenantSettingsPayload,
): Promise<TenantSettings> {
  const response = await client.put<TenantSettingsResponse>('/settings', payload);
  return response.data.data;
}

/** Every timezone the API accepts, with its current offset. */
export async function getTimezones(): Promise<TimezoneOption[]> {
  const response = await client.get<{ data: TimezoneOption[] }>('/settings/timezones');
  return response.data.data;
}

export type LogoVariant = 'default' | 'dark';

/** POST /settings/logo: replaces the logo (or its dark variant); the server re-encodes it. */
export async function uploadLogo(file: File, variant: LogoVariant): Promise<TenantSettings> {
  const body = new FormData();
  body.append('file', file);
  if (variant === 'dark') {
    body.append('variant', 'dark');
  }
  const response = await client.post<TenantSettingsResponse>('/settings/logo', body);
  return response.data.data;
}

export async function removeLogo(variant: LogoVariant): Promise<TenantSettings> {
  const response = await client.delete<TenantSettingsResponse>('/settings/logo', {
    params: variant === 'dark' ? { variant: 'dark' } : undefined,
  });
  return response.data.data;
}

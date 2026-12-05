import { useCachedQuery, useLocale } from '@servexa/shared';
import { useOwner } from '../../../offline/useOutbox';
import { getDevice } from '../api/devices.api';
import type { Device } from '../types';

export interface UseDeviceResult {
  device: Device | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** One device; opened again in the session, it shows at once and refreshes behind. */
export function useDevice(deviceId: number | null): UseDeviceResult {
  const { locale, t } = useLocale();
  const owner = useOwner();
  const valid = deviceId !== null && Number.isInteger(deviceId) && deviceId > 0;
  const query = useCachedQuery<Device>(
    owner && valid ? `device|${owner}|${locale}|${deviceId}` : null,
    () => getDevice(deviceId as number),
    t.errors.deviceLoadFailed,
  );
  return {
    device: query.data,
    loading: query.loading,
    // A failed refresh keeps the device shown rather than an error page
    error: query.data ? null : query.error,
    reload: query.refresh,
  };
}

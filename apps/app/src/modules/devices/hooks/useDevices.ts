import { usePagedList, useCachedQuery, useLocale } from '@servexa/shared';
import { useOwner } from '../../../offline/useOutbox';
import { listCustomersDropdown, listDevices } from '../api/devices.api';
import type { CustomerOption, Device, DeviceCategory, DeviceStatus } from '../types';

export interface UseDevicesParams {
  customer_id: string;
  category: DeviceCategory | '';
  status: DeviceStatus | '';
  search: string;
}

export interface UseDevicesResult {
  devices: Device[];
  customers: CustomerOption[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  refresh: () => void;
}

/**
 * The device list, paged by the server. What was loaded is kept in memory,
 * so coming back to the list shows it at once while it is refreshed.
 */
export function useDevices({ customer_id, category, status, search }: UseDevicesParams): UseDevicesResult {
  const { locale, t } = useLocale();
  const owner = useOwner();
  const query = { customer_id, category, status, search: search.trim() };
  const key = owner ? `devices|${owner}|${locale}|${JSON.stringify(query)}` : null;

  const list = usePagedList<Device>(key, (page) => listDevices({ ...query, page }), t.errors.devicesLoadFailed);
  // The customer filter's choices; auxiliary, so a failure only leaves it empty
  const customers = useCachedQuery<CustomerOption[]>(owner ? `customers-dropdown|${owner}|${locale}` : null, listCustomersDropdown);

  return {
    devices: list.items,
    customers: customers.data ?? [],
    loading: list.loading,
    loadingMore: list.loadingMore,
    // With rows already shown, a failed refresh keeps them rather than an error page
    error: list.items.length > 0 ? null : list.error,
    hasMore: list.hasMore,
    loadMore: list.loadMore,
    refresh: list.refresh,
  };
}

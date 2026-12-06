import { client } from '@servexa/shared';
import type {
  PaginatedWarrantyDevicesResponse,
  WarrantyContractFilter,
  WarrantySegment,
  WarrantySummaryCounts,
  WarrantySummaryResponse,
} from '../types';

export interface ListWarrantiesParams {
  warranty: WarrantySegment;
  page?: number;
  /** Narrows the list to one contract's devices; the segment is then ignored. */
  filter?: WarrantyContractFilter | null;
}

export async function listWarrantyDevices({
  warranty,
  page = 1,
  filter = null,
}: ListWarrantiesParams): Promise<PaginatedWarrantyDevicesResponse> {
  const params: Record<string, string | number> = {
    orderBy: 'warranty_ends_at',
    direction: 'asc',
  };

  if (filter) {
    params.contract = filter.contractId;
    if (filter.deviceIds.length > 0) {
      params.devices = filter.deviceIds.join(',');
    }
  } else {
    params.warranty = warranty;
  }

  if (page > 1) {
    params.page = page;
  }

  const response = await client.get<PaginatedWarrantyDevicesResponse>(
    '/devices',
    { params },
  );

  return response.data;
}

export async function getWarrantySummary(): Promise<WarrantySummaryCounts> {
  const response = await client.get<WarrantySummaryResponse>(
    '/devices/warranty-summary',
  );
  return response.data.data;
}

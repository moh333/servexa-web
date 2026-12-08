import axios from 'axios';
import { apiError, client, viewerTimezone, type ParsedApiError } from '@servexa/shared';
import type { ReferenceDescription, ReferenceWarning } from '@servexa/shared';
import type {
  BoardColumn,
  BulkVisitPayload,
  CreatedVisit,
  NewVisitPayload,
  PaginatedServiceRequestsResponse,
  ServiceRequest,
  EngineerOption,
  PaginatedVisitsResponse,
  ScheduleVisit,
  Visit,
  VisitAttachment,
  VisitPayload,
  VisitResponse,
  VisitStatusValue,
  VisitTypeValue,
} from '../types';

export type VisitOrderBy = 'scheduled_at' | 'created_at' | 'status';

export type VisitSortDirection = 'asc' | 'desc';

export interface ListVisitsParams {
  status?: VisitStatusValue | '';
  type?: VisitTypeValue | '';
  engineer_id?: number | '';
  customer_id?: number | '';
  scheduled_from?: string;
  scheduled_to?: string;
  page?: number;
  orderBy?: VisitOrderBy;
  direction?: VisitSortDirection;
}

export async function listVisits(
  params: ListVisitsParams = {},
): Promise<PaginatedVisitsResponse> {
  const query: Record<string, string | number> = {};

  if (params.status) {
    query.status = params.status;
  }
  if (params.type) {
    query.type = params.type;
  }
  if (params.engineer_id) {
    query.engineer_id = params.engineer_id;
  }
  if (params.customer_id) {
    query.customer_id = params.customer_id;
  }
  if (params.scheduled_from) {
    query.scheduled_from = params.scheduled_from;
  }
  if (params.scheduled_to) {
    query.scheduled_to = params.scheduled_to;
  }
  if (params.page && params.page > 1) {
    query.page = params.page;
  }
  if (params.orderBy) {
    query.orderBy = params.orderBy;
  }
  if (params.direction) {
    query.direction = params.direction;
  }

  const response = await client.get<PaginatedVisitsResponse>('/visits', {
    params: query,
  });
  return response.data;
}

export async function getVisit(id: number): Promise<Visit> {
  const response = await client.get<VisitResponse>(`/visits/${id}`);
  return response.data.data;
}

/** The visit, and any warning it saved past (a reference naming another governorate). */
export async function createVisit(payload: NewVisitPayload): Promise<CreatedVisit> {
  const response = await client.post<VisitResponse & { warnings?: ReferenceWarning[] }>(
    '/visits',
    payload,
  );
  return { visit: response.data.data, warnings: response.data.warnings ?? [] };
}

export async function updateVisit(
  id: number,
  payload: Partial<VisitPayload>,
): Promise<Visit> {
  const response = await client.put<VisitResponse>(`/visits/${id}`, payload);
  return response.data.data;
}

export async function deleteVisit(id: number): Promise<void> {
  await client.delete(`/visits/${id}`);
}

export async function skipVisit(id: number): Promise<Visit> {
  const response = await client.post<VisitResponse>(
    `/visits/${id}/transition`,
    { status: 'skipped' },
  );
  return response.data.data;
}

/** A bulk 422 that names the device ids that made it fail. */
export class BulkScheduleError extends Error {
  readonly parsed: ParsedApiError;
  readonly invalidDeviceIds: number[];

  constructor(parsed: ParsedApiError, invalidDeviceIds: number[]) {
    super(parsed.message);
    this.name = 'BulkScheduleError';
    this.parsed = parsed;
    this.invalidDeviceIds = invalidDeviceIds;
  }
}

export async function bulkCreateVisits(
  payload: BulkVisitPayload,
): Promise<Visit[]> {
  try {
    const response = await client.post<{ data: Visit[] }>(
      '/visits/bulk',
      payload,
    );
    return response.data.data;
  } catch (err: unknown) {
    const invalid =
      axios.isAxiosError<{ invalid_device_ids?: unknown }>(err) &&
      Array.isArray(err.response?.data?.invalid_device_ids)
        ? err.response.data.invalid_device_ids.map(Number)
        : [];
    throw new BulkScheduleError(apiError(err), invalid);
  }
}

export async function getVisitCalendar(params: {
  from: string;
  to: string;
  engineer_id?: number | '';
}): Promise<ScheduleVisit[]> {
  const response = await client.get<{ data: ScheduleVisit[] }>(
    '/visits/calendar',
    {
      params: {
        from: params.from,
        to: params.to,
        ...(params.engineer_id ? { engineer_id: params.engineer_id } : {}),
        timezone: viewerTimezone(),
      },
    },
  );
  return response.data.data;
}

/**
 * @param timezone the day's timezone; defaults to the viewer's. Pass null to
 *   use the application's, as the dashboard does to match its own "today".
 */
export async function getVisitBoard(
  date: string,
  timezone: string | null | undefined = viewerTimezone(),
): Promise<BoardColumn[]> {
  const response = await client.get<{ data: BoardColumn[] }>('/visits/board', {
    params: timezone ? { date, timezone } : { date },
  });
  return response.data.data;
}

export async function listEngineers(): Promise<EngineerOption[]> {
  const response = await client.get<{ data: EngineerOption[] }>(
    '/visits/engineers',
  );
  return response.data.data;
}

export async function listVisitAttachments(
  visitId: number,
): Promise<VisitAttachment[]> {
  const response = await client.get<{ data: VisitAttachment[] }>(
    `/visits/${visitId}/attachments`,
  );
  return response.data.data;
}

/** Attachments are never public: fetch with the session's token as a blob. */
export async function fetchVisitAttachmentBlob(
  visitId: number,
  attachmentId: number,
  signal?: AbortSignal,
): Promise<Blob> {
  const response = await client.get<Blob>(
    `/visits/${visitId}/attachments/${attachmentId}/file`,
    { responseType: 'blob', signal },
  );
  return response.data;
}

export async function deleteVisitAttachment(
  visitId: number,
  attachmentId: number,
): Promise<void> {
  await client.delete(`/visits/${visitId}/attachments/${attachmentId}`);
}

/** Reads a typed reference: its parts, what is wrong with it, and warnings for the device. */
export async function describeReference(
  reference: string,
  deviceId: number | null,
  signal?: AbortSignal,
): Promise<ReferenceDescription> {
  const response = await client.get<{ data: ReferenceDescription }>(
    '/service-requests/reference',
    { params: deviceId ? { reference, device_id: deviceId } : { reference }, signal },
  );
  return response.data.data;
}

/** The device's open requests: what a new visit may follow up. */
export async function listOpenRequests(deviceId: number): Promise<ServiceRequest[]> {
  const response = await client.get<{ data: ServiceRequest[] }>(
    `/devices/${deviceId}/open-requests`,
  );
  return response.data.data;
}

export interface ListServiceRequestsParams {
  type?: string;
  status?: string;
  area_code?: string;
  customer_id?: number | '';
  device_id?: number | '';
  opened_from?: string;
  opened_to?: string;
  search?: string;
  page?: number;
}

export async function listServiceRequests(
  params: ListServiceRequestsParams = {},
): Promise<PaginatedServiceRequestsResponse> {
  const query: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value !== undefined && value !== null && !(key === 'page' && value === 1)) {
      query[key] = value as string | number;
    }
  }
  const response = await client.get<PaginatedServiceRequestsResponse>('/service-requests', {
    params: query,
  });
  return response.data;
}

export async function getServiceRequest(id: number): Promise<ServiceRequest> {
  const response = await client.get<{ data: ServiceRequest }>(`/service-requests/${id}`);
  return response.data.data;
}

/** Records the reference of a request opened without one. */
export async function setServiceRequestReference(
  id: number,
  reference: string,
): Promise<{ request: ServiceRequest; warnings: ReferenceWarning[] }> {
  const response = await client.patch<{ data: ServiceRequest; warnings?: ReferenceWarning[] }>(
    `/service-requests/${id}`,
    { reference },
  );
  return { request: response.data.data, warnings: response.data.warnings ?? [] };
}

export async function closeServiceRequest(id: number): Promise<ServiceRequest> {
  const response = await client.post<{ data: ServiceRequest }>(`/service-requests/${id}/close`);
  return response.data.data;
}

export async function reopenServiceRequest(id: number): Promise<ServiceRequest> {
  const response = await client.post<{ data: ServiceRequest }>(`/service-requests/${id}/reopen`);
  return response.data.data;
}

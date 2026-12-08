import { client, type ReferenceDescription } from '@servexa/shared';
import type {
  NewVisitPayload,
  OpenServiceRequest,
  LastVisit,
  PaginatedVisitsResponse,
  TodayVisitsResponse,
  UnscheduledGroup,
  Visit,
  VisitAttachment,
  VisitReport,
  VisitResponse,
} from '../types';
import type { VisitOrderBy } from '../lib/visitFilters';

export interface ListVisitsParams {
  scheduled_from?: string;
  scheduled_to?: string;
  status?: string;
  type?: string;
  customer_id?: number | string;
  /** Customer, device name or serial, contract reference. */
  search?: string;
  device_id?: number;
  orderBy?: VisitOrderBy;
  direction?: 'asc' | 'desc';
  page?: number;
  per_page?: number;
}

/** Past or filtered visits; for an engineer the API returns only their own. */
export async function listVisits(params: ListVisitsParams = {}): Promise<PaginatedVisitsResponse> {
  const query: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && !(key === 'page' && value === 1)) {
      query[key] = value as string | number;
    }
  }
  const response = await client.get<PaginatedVisitsResponse>('/visits', { params: query });
  return response.data;
}

/** The customers of his visits, for the visits screen's filter. */
export async function listVisitCustomers(): Promise<Array<{ id: number; name: string }>> {
  const response = await client.get<{ data: Array<{ id: number; name: string }> }>('/visits/customers');
  return response.data.data;
}

/** The whole day, every status: what is next, under way and done. */
export async function listTodayVisits(): Promise<Visit[]> {
  const response = await client.get<TodayVisitsResponse>('/visits/today', { params: { all: 1 } });
  return response.data.data;
}

export async function getVisit(id: number): Promise<Visit> {
  const response = await client.get<VisitResponse>(`/visits/${id}`);
  return response.data.data;
}

/** The engineer's own visits awaiting a date, grouped by customer. */
export async function listUnscheduledVisits(): Promise<{ groups: UnscheduledGroup[]; total: number }> {
  const response = await client.get<{ data: UnscheduledGroup[]; meta: { total: number } }>('/visits/unscheduled');
  return { groups: response.data.data, total: response.data.meta.total };
}

/**
 * Dates visits already assigned to him: the first at scheduledAt, each next
 * one intervalMinutes later, in the order given. All or none.
 */
export async function scheduleVisits(visitIds: number[], scheduledAt: string, intervalMinutes: number): Promise<Visit[]> {
  const response = await client.post<{ data: Visit[] }>('/visits/schedule', {
    visit_ids: visitIds,
    scheduled_at: scheduledAt,
    interval_minutes: intervalMinutes,
  });
  return response.data.data;
}

/** A booked visit back to awaiting a date, while nothing has happened on it. */
export async function unscheduleVisit(id: number): Promise<Visit> {
  const response = await client.post<VisitResponse>(`/visits/${id}/transition`, { status: 'unscheduled' });
  return response.data.data;
}

/** Scheduling, for users who hold schedule_visits. */
export async function createVisit(payload: NewVisitPayload): Promise<Visit> {
  const response = await client.post<VisitResponse>('/visits', payload);
  return response.data.data;
}

/** arrivedAt: when the engineer tapped arrival, if that was offline. */
export async function arriveVisit(id: number, arrivedAt: string): Promise<Visit> {
  const response = await client.post<VisitResponse>(`/visits/${id}/arrive`, { arrived_at: arrivedAt });
  return response.data.data;
}

export async function completeVisit(
  id: number,
  report: VisitReport,
  completedAt: string,
  idempotencyKey: string,
  closeRequest?: boolean,
): Promise<Visit> {
  const optional = (value: string) => (value.trim() ? value.trim() : null);
  const response = await client.post<VisitResponse>(
    `/visits/${id}/transition`,
    {
      status: 'completed',
      findings: report.findings.trim(),
      actions_taken: optional(report.actions_taken),
      parts_used: optional(report.parts_used),
      customer_signature: optional(report.customer_signature),
      completed_at: completedAt,
      ...(closeRequest === undefined ? {} : { close_request: closeRequest }),
    },
    { headers: { 'Idempotency-Key': idempotencyKey } },
  );
  return response.data.data;
}

export async function listAttachments(visitId: number): Promise<VisitAttachment[]> {
  const response = await client.get<{ data: VisitAttachment[] }>(`/visits/${visitId}/attachments`);
  return response.data.data;
}

export async function uploadAttachment(
  visitId: number,
  photo: Blob,
  name: string,
  idempotencyKey: string,
  onProgress?: (fraction: number) => void,
): Promise<VisitAttachment> {
  const form = new FormData();
  form.append('file', photo, name);
  const response = await client.post<{ data: VisitAttachment }>(`/visits/${visitId}/attachments`, form, {
    headers: { 'Content-Type': 'multipart/form-data', 'Idempotency-Key': idempotencyKey },
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(event.loaded / event.total);
      }
    },
  });
  return response.data.data;
}

/** The image itself: served only to signed-in users, so fetched with the token. */
export async function getAttachmentFile(visitId: number, attachmentId: number): Promise<Blob> {
  const response = await client.get<Blob>(`/visits/${visitId}/attachments/${attachmentId}/file`, {
    responseType: 'blob',
  });
  return response.data;
}

export async function getLastVisit(deviceId: number): Promise<LastVisit | null> {
  const response = await client.get<{ data: LastVisit | null }>(`/devices/${deviceId}/last-visit`);
  return response.data.data;
}

export interface EngineerOption {
  id: number;
  name: string;
}

export async function listEngineerOptions(): Promise<EngineerOption[]> {
  const response = await client.get<{ data: EngineerOption[] }>('/visits/engineers');
  return response.data.data;
}

/** The device's open requests: what a new visit may follow up. */
export async function listOpenRequests(deviceId: number): Promise<OpenServiceRequest[]> {
  const response = await client.get<{ data: OpenServiceRequest[] }>(`/devices/${deviceId}/open-requests`);
  return response.data.data;
}

/** Reads a typed reference: its parts, its problems, and warnings for the device. */
export async function describeReference(reference: string, deviceId: number, signal?: AbortSignal): Promise<ReferenceDescription> {
  const response = await client.get<{ data: ReferenceDescription }>('/service-requests/reference', {
    params: { reference, device_id: deviceId },
    signal,
  });
  return response.data.data;
}

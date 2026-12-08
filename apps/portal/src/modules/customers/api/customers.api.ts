import { client } from '@servexa/shared';
import type {
  Customer,
  CustomerDropdownResponse,
  CustomerPayload,
  CustomerResponse,
  CustomerTabContract,
  CustomerTabDevice,
  CustomerTabVisit,
  PaginatedCustomersResponse,
  PaginatedTabResponse,
} from '../types';

export interface ListCustomersParams {
  governorate?: string;
  area_code?: string;
  city?: string;
  search?: string;
  page?: number;
  /** Only what this import created. */
  import_id?: number | null;
}

export async function listCustomers(
  params: ListCustomersParams = {},
): Promise<PaginatedCustomersResponse> {
  const query: Record<string, string | number> = {};

  if (params.governorate && params.governorate.trim()) {
    query.governorate = params.governorate.trim();
  }
  if (params.area_code) {
    query.area_code = params.area_code;
  }
  if (params.city && params.city.trim()) {
    query.city = params.city.trim();
  }
  if (params.search && params.search.trim()) {
    query.search = params.search.trim();
  }
  if (params.import_id) {
    query.import = params.import_id;
  }
  if (params.page && params.page > 1) {
    query.page = params.page;
  }

  const response = await client.get<PaginatedCustomersResponse>('/customers', {
    params: query,
  });

  return response.data;
}

export async function listCustomersDropdown(): Promise<Customer[]> {
  const response = await client.get<CustomerDropdownResponse>(
    '/customers/dropdown',
  );
  return response.data.data;
}

export async function getCustomer(id: number): Promise<Customer> {
  const response = await client.get<CustomerResponse>(`/customers/${id}`);
  return response.data.data;
}

export async function createCustomer(
  payload: CustomerPayload,
): Promise<Customer> {
  const response = await client.post<CustomerResponse>('/customers', payload);
  return response.data.data;
}

export async function updateCustomer(
  id: number,
  payload: Partial<CustomerPayload>,
): Promise<Customer> {
  const response = await client.put<CustomerResponse>(
    `/customers/${id}`,
    payload,
  );
  return response.data.data;
}

export async function deleteCustomer(id: number): Promise<void> {
  await client.delete(`/customers/${id}`);
}

export async function listCustomerContracts(
  customerId: number,
  page = 1,
): Promise<PaginatedTabResponse<CustomerTabContract>> {
  const response = await client.get<PaginatedTabResponse<CustomerTabContract>>(
    '/contracts',
    {
      params: {
        customer_id: customerId,
        ...(page > 1 ? { page } : {}),
      },
    },
  );
  return response.data;
}

export async function listCustomerDevices(
  customerId: number,
  page = 1,
): Promise<PaginatedTabResponse<CustomerTabDevice>> {
  const response = await client.get<PaginatedTabResponse<CustomerTabDevice>>(
    '/devices',
    {
      params: {
        customer_id: customerId,
        ...(page > 1 ? { page } : {}),
      },
    },
  );
  return response.data;
}

export async function listCustomerVisits(
  customerId: number,
  page = 1,
): Promise<PaginatedTabResponse<CustomerTabVisit>> {
  const response = await client.get<PaginatedTabResponse<CustomerTabVisit>>(
    '/visits',
    {
      params: {
        customer_id: customerId,
        ...(page > 1 ? { page } : {}),
      },
    },
  );
  return response.data;
}

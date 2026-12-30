import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminCustomerQueryParams,
  AdminCustomer,
  AdminCustomerCreateRequest,
  AdminCustomerUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Customers Service
 *
 * Manages customers through the WooCommerce REST API (wp-json/wc/v3/customers)
 */
export class AdminCustomerService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/customers';

  /**
   * List customers
   */
  list(
    params?: AdminCustomerQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminCustomer[], AdminCustomerQueryParams> {
    const request = async (
      pageParams?: AdminCustomerQueryParams
    ): Promise<ApiPaginationResult<AdminCustomer[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<AdminCustomer[]>(
        url,
        options
      );
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single customer by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminCustomer>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminCustomer>(url, options);
    return { data, error };
  }

  /**
   * Create a new customer
   */
  async create(
    customer: AdminCustomerCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminCustomer>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminCustomer,
      AdminCustomerCreateRequest
    >(url, customer, options);

    return { data, error };
  }

  /**
   * Update a customer
   */
  async update(
    id: number,
    customer: AdminCustomerUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminCustomer>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminCustomer,
      AdminCustomerUpdateRequest
    >(url, customer, options);

    return { data, error };
  }

  /**
   * Delete a customer
   */
  async delete(
    id: number,
    force = false,
    reassign = 0,
    options?: RequestOptions
  ): Promise<ApiResult<AdminCustomer>> {
    const query = qs.stringify({ force, reassign }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminCustomer>(url, options);

    return { data, error };
  }

  /**
   * Batch create/update/delete customers
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminCustomerCreateRequest[];
      update?: Array<AdminCustomerUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminCustomer[];
      update?: AdminCustomer[];
      delete?: AdminCustomer[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminCustomer[];
        update?: AdminCustomer[];
        delete?: AdminCustomer[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

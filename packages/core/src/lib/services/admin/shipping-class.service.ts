import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminShippingClassQueryParams,
  AdminShippingClass,
  AdminShippingClassCreateRequest,
  AdminShippingClassUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Shipping Classes Service
 *
 * Manages shipping classes through the WooCommerce REST API (wp-json/wc/v3/products/shipping_classes)
 */
export class AdminShippingClassService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/products/shipping_classes';

  /**
   * List shipping classes
   */
  list(
    params?: AdminShippingClassQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminShippingClass[], AdminShippingClassQueryParams> {
    const request = async (
      pageParams?: AdminShippingClassQueryParams
    ): Promise<ApiPaginationResult<AdminShippingClass[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<
        AdminShippingClass[]
      >(url, options);
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single shipping class by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminShippingClass>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminShippingClass>(
      url,
      options
    );
    return { data, error };
  }

  /**
   * Create a new shipping class
   */
  async create(
    shippingClass: AdminShippingClassCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminShippingClass>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminShippingClass,
      AdminShippingClassCreateRequest
    >(url, shippingClass, options);

    return { data, error };
  }

  /**
   * Update a shipping class
   */
  async update(
    id: number,
    shippingClass: AdminShippingClassUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminShippingClass>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminShippingClass,
      AdminShippingClassUpdateRequest
    >(url, shippingClass, options);

    return { data, error };
  }

  /**
   * Delete a shipping class
   */
  async delete(
    id: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminShippingClass>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminShippingClass>(
      url,
      options
    );

    return { data, error };
  }

  /**
   * Batch create/update/delete shipping classes
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminShippingClassCreateRequest[];
      update?: Array<AdminShippingClassUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminShippingClass[];
      update?: AdminShippingClass[];
      delete?: AdminShippingClass[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminShippingClass[];
        update?: AdminShippingClass[];
        delete?: AdminShippingClass[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

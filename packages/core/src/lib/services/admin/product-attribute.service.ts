import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminProductAttributeQueryParams,
  AdminProductAttributeEntity,
  AdminProductAttributeCreateRequest,
  AdminProductAttributeUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Product Attributes Service
 *
 * Manages product attributes through the WooCommerce REST API (wp-json/wc/v3/products/attributes)
 */
export class AdminProductAttributeService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/products/attributes';

  /**
   * List product attributes
   */
  list(
    params?: AdminProductAttributeQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<
    AdminProductAttributeEntity[],
    AdminProductAttributeQueryParams
  > {
    const request = async (
      pageParams?: AdminProductAttributeQueryParams
    ): Promise<ApiPaginationResult<AdminProductAttributeEntity[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<
        AdminProductAttributeEntity[]
      >(url, options);
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single product attribute by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductAttributeEntity>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminProductAttributeEntity>(
      url,
      options
    );
    return { data, error };
  }

  /**
   * Create a new product attribute
   */
  async create(
    attribute: AdminProductAttributeCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductAttributeEntity>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminProductAttributeEntity,
      AdminProductAttributeCreateRequest
    >(url, attribute, options);

    return { data, error };
  }

  /**
   * Update a product attribute
   */
  async update(
    id: number,
    attribute: AdminProductAttributeUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductAttributeEntity>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminProductAttributeEntity,
      AdminProductAttributeUpdateRequest
    >(url, attribute, options);

    return { data, error };
  }

  /**
   * Delete a product attribute
   */
  async delete(
    id: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductAttributeEntity>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminProductAttributeEntity>(
      url,
      options
    );

    return { data, error };
  }

  /**
   * Batch create/update/delete product attributes
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminProductAttributeCreateRequest[];
      update?: Array<AdminProductAttributeUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminProductAttributeEntity[];
      update?: AdminProductAttributeEntity[];
      delete?: AdminProductAttributeEntity[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminProductAttributeEntity[];
        update?: AdminProductAttributeEntity[];
        delete?: AdminProductAttributeEntity[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

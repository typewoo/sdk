import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminProductAttributeTermQueryParams,
  AdminProductAttributeTerm,
  AdminProductAttributeTermCreateRequest,
  AdminProductAttributeTermUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Attribute Terms Service
 *
 * Manages attribute terms through the WooCommerce REST API (wp-json/wc/v3/products/attributes/:attribute_id/terms)
 */
export class AdminProductAttributeTermService extends BaseService {
  /**
   * List attribute terms for a specific attribute
   */
  list(
    attributeId: number,
    params?: AdminProductAttributeTermQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<
    AdminProductAttributeTerm[],
    AdminProductAttributeTermQueryParams
  > {
    const request = async (
      pageParams?: AdminProductAttributeTermQueryParams
    ): Promise<ApiPaginationResult<AdminProductAttributeTerm[]>> => {
      const endpoint = `wp-json/wc/v3/products/attributes/${attributeId}/terms`;
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<
        AdminProductAttributeTerm[]
      >(url, options);
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single attribute term by ID
   */
  async get(
    attributeId: number,
    termId: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductAttributeTerm>> {
    const endpoint = `wp-json/wc/v3/products/attributes/${attributeId}/terms`;
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${endpoint}/${termId}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminProductAttributeTerm>(
      url,
      options
    );
    return { data, error };
  }

  /**
   * Create a new attribute term
   */
  async create(
    attributeId: number,
    term: AdminProductAttributeTermCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductAttributeTerm>> {
    const endpoint = `wp-json/wc/v3/products/attributes/${attributeId}/terms`;
    const url = `/${endpoint}`;
    const { data, error } = await this.http.post<
      AdminProductAttributeTerm,
      AdminProductAttributeTermCreateRequest
    >(url, term, options);

    return { data, error };
  }

  /**
   * Update an attribute term
   */
  async update(
    attributeId: number,
    termId: number,
    term: AdminProductAttributeTermUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductAttributeTerm>> {
    const endpoint = `wp-json/wc/v3/products/attributes/${attributeId}/terms`;
    const url = `/${endpoint}/${termId}`;
    const { data, error } = await this.http.put<
      AdminProductAttributeTerm,
      AdminProductAttributeTermUpdateRequest
    >(url, term, options);

    return { data, error };
  }

  /**
   * Delete an attribute term
   */
  async delete(
    attributeId: number,
    termId: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductAttributeTerm>> {
    const endpoint = `wp-json/wc/v3/products/attributes/${attributeId}/terms`;
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${endpoint}/${termId}?${query}`;
    const { data, error } = await this.http.delete<AdminProductAttributeTerm>(
      url,
      options
    );

    return { data, error };
  }

  /**
   * Batch create/update/delete attribute terms
   *
   * The response only has the operations that were sent.
   */
  async batch(
    attributeId: number,
    operations: {
      create?: AdminProductAttributeTermCreateRequest[];
      update?: Array<AdminProductAttributeTermUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminProductAttributeTerm[];
      update?: AdminProductAttributeTerm[];
      delete?: AdminProductAttributeTerm[];
    }>
  > {
    const endpoint = `wp-json/wc/v3/products/attributes/${attributeId}/terms`;
    const url = `/${endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminProductAttributeTerm[];
        update?: AdminProductAttributeTerm[];
        delete?: AdminProductAttributeTerm[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

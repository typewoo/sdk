import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminBrandQueryParams,
  AdminBrand,
  AdminBrandCreateRequest,
  AdminBrandUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Product Brands Service
 *
 * Manages product brands through the WooCommerce REST API (wp-json/wc/v3/products/brands)
 */
export class AdminProductBrandService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/products/brands';

  /**
   * List product brands
   */
  list(
    params?: AdminBrandQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminBrand[], AdminBrandQueryParams> {
    const request = async (
      pageParams?: AdminBrandQueryParams
    ): Promise<ApiPaginationResult<AdminBrand[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<AdminBrand[]>(
        url,
        options
      );
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single product brand by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminBrand>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminBrand>(url, options);
    return { data, error };
  }

  /**
   * Create a new product brand
   */
  async create(
    brand: AdminBrandCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminBrand>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminBrand,
      AdminBrandCreateRequest
    >(url, brand, options);

    return { data, error };
  }

  /**
   * Update a product brand
   */
  async update(
    id: number,
    brand: AdminBrandUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminBrand>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminBrand,
      AdminBrandUpdateRequest
    >(url, brand, options);

    return { data, error };
  }

  /**
   * Delete a product brand
   */
  async delete(
    id: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminBrand>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminBrand>(url, options);

    return { data, error };
  }

  /**
   * Batch create/update/delete product brands
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminBrandCreateRequest[];
      update?: Array<AdminBrandUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminBrand[];
      update?: AdminBrand[];
      delete?: AdminBrand[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminBrand[];
        update?: AdminBrand[];
        delete?: AdminBrand[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

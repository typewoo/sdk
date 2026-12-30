import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminCouponQueryParams,
  AdminCoupon,
  AdminCouponCreateRequest,
  AdminCouponUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Coupons Service
 *
 * Manages coupons through the WooCommerce REST API (wp-json/wc/v3/coupons)
 */
export class AdminCouponService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/coupons';

  /**
   * List coupons with pagination support.
   *
   * @example
   * ```typescript
   * // Standard usage (backward compatible)
   * const { data, pagination } = await sdk.admin.coupons.list({ per_page: 10 });
   *
   * // Loop through all pages with callback
   * await sdk.admin.coupons
   *   .list({ per_page: 10 })
   *   .loop({
   *     onPage: ({ pagination }) => {
   *       console.log(`Total pages: ${pagination?.totalPages ?? 'unknown'}`);
   *     },
   *   });
   *
   * // Simple - get all items
   * const { data: allCoupons } = await sdk.admin.coupons.list().loop();
   * ```
   */
  list(
    params?: AdminCouponQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminCoupon[], AdminCouponQueryParams> {
    const request = async (
      pageParams?: AdminCouponQueryParams
    ): Promise<ApiPaginationResult<AdminCoupon[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<AdminCoupon[]>(
        url,
        options
      );
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single coupon by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminCoupon>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminCoupon>(url, options);
    return { data, error };
  }

  /**
   * Create a new coupon
   */
  async create(
    coupon: AdminCouponCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminCoupon>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminCoupon,
      AdminCouponCreateRequest
    >(url, coupon, options);

    return { data, error };
  }

  /**
   * Update a coupon
   */
  async update(
    id: number,
    coupon: AdminCouponUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminCoupon>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminCoupon,
      AdminCouponUpdateRequest
    >(url, coupon, options);

    return { data, error };
  }

  /**
   * Delete a coupon
   */
  async delete(
    id: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminCoupon>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminCoupon>(url, options);

    return { data, error };
  }

  /**
   * Batch create/update/delete coupons
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminCouponCreateRequest[];
      update?: Array<AdminCouponUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminCoupon[];
      update?: AdminCoupon[];
      delete?: AdminCoupon[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminCoupon[];
        update?: AdminCoupon[];
        delete?: AdminCoupon[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

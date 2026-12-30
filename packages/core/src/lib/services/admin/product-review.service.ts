import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminProductReviewQueryParams,
  AdminProductReview,
  AdminProductReviewCreateRequest,
  AdminProductReviewDeleted,
  AdminProductReviewDeleteResponse,
  AdminProductReviewUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Product Reviews Service
 *
 * Manages product reviews through the WooCommerce REST API (wp-json/wc/v3/products/reviews)
 */
export class AdminProductReviewService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/products/reviews';

  /**
   * List product reviews
   */
  list(
    params?: AdminProductReviewQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminProductReview[], AdminProductReviewQueryParams> {
    const request = async (
      pageParams?: AdminProductReviewQueryParams
    ): Promise<ApiPaginationResult<AdminProductReview[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<
        AdminProductReview[]
      >(url, options);
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single product review by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductReview>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminProductReview>(
      url,
      options
    );
    return { data, error };
  }

  /**
   * Create a new product review
   */
  async create(
    review: AdminProductReviewCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductReview>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminProductReview,
      AdminProductReviewCreateRequest
    >(url, review, options);

    return { data, error };
  }

  /**
   * Update a product review
   */
  async update(
    id: number,
    review: AdminProductReviewUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductReview>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminProductReview,
      AdminProductReviewUpdateRequest
    >(url, review, options);

    return { data, error };
  }

  /**
   * Delete a product review
   */
  delete(
    id: number,
    force?: false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductReview>>;
  delete(
    id: number,
    force: true,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductReviewDeleted>>;
  delete(
    id: number,
    force?: boolean,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductReviewDeleteResponse>>;
  async delete(
    id: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminProductReviewDeleteResponse>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } =
      await this.http.delete<AdminProductReviewDeleteResponse>(url, options);

    return { data, error };
  }

  /**
   * Batch create/update/delete product reviews
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminProductReviewCreateRequest[];
      update?: Array<AdminProductReviewUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminProductReview[];
      update?: AdminProductReview[];
      delete?: AdminProductReviewDeleted[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminProductReview[];
        update?: AdminProductReview[];
        delete?: AdminProductReviewDeleted[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

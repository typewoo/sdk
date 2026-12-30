import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminTaxonomyTagQueryParams,
  AdminTaxonomyTag,
  AdminTaxonomyTagCreateRequest,
  AdminTaxonomyTagUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Product Tags Service
 *
 * Manages product tags through the WooCommerce REST API (wp-json/wc/v3/products/tags)
 */
export class AdminProductTagService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/products/tags';

  /**
   * List product tags
   */
  list(
    params?: AdminTaxonomyTagQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminTaxonomyTag[], AdminTaxonomyTagQueryParams> {
    const request = async (
      pageParams?: AdminTaxonomyTagQueryParams
    ): Promise<ApiPaginationResult<AdminTaxonomyTag[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<AdminTaxonomyTag[]>(
        url,
        options
      );
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single product tag by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminTaxonomyTag>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminTaxonomyTag>(url, options);
    return { data, error };
  }

  /**
   * Create a new product tag
   */
  async create(
    tag: AdminTaxonomyTagCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTaxonomyTag>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminTaxonomyTag,
      AdminTaxonomyTagCreateRequest
    >(url, tag, options);

    return { data, error };
  }

  /**
   * Update a product tag
   */
  async update(
    id: number,
    tag: AdminTaxonomyTagUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTaxonomyTag>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminTaxonomyTag,
      AdminTaxonomyTagUpdateRequest
    >(url, tag, options);

    return { data, error };
  }

  /**
   * Delete a product tag
   */
  async delete(
    id: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTaxonomyTag>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminTaxonomyTag>(
      url,
      options
    );

    return { data, error };
  }

  /**
   * Batch create/update/delete product tags
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminTaxonomyTagCreateRequest[];
      update?: Array<AdminTaxonomyTagUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminTaxonomyTag[];
      update?: AdminTaxonomyTag[];
      delete?: AdminTaxonomyTag[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminTaxonomyTag[];
        update?: AdminTaxonomyTag[];
        delete?: AdminTaxonomyTag[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

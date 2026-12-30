import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminWebhookQueryParams,
  AdminWebhook,
  AdminWebhookCreateRequest,
  AdminWebhookUpdateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Webhooks Service
 *
 * Manages webhooks through the WooCommerce REST API (wp-json/wc/v3/webhooks)
 */
export class AdminWebhookService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/webhooks';

  /**
   * List webhooks
   */
  list(
    params?: AdminWebhookQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminWebhook[], AdminWebhookQueryParams> {
    const request = async (
      pageParams?: AdminWebhookQueryParams
    ): Promise<ApiPaginationResult<AdminWebhook[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<AdminWebhook[]>(
        url,
        options
      );
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single webhook by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminWebhook>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminWebhook>(url, options);
    return { data, error };
  }

  /**
   * Create a new webhook
   */
  async create(
    webhook: AdminWebhookCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminWebhook>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminWebhook,
      AdminWebhookCreateRequest
    >(url, webhook, options);

    return { data, error };
  }

  /**
   * Update a webhook
   */
  async update(
    id: number,
    webhook: AdminWebhookUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminWebhook>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminWebhook,
      AdminWebhookUpdateRequest
    >(url, webhook, options);

    return { data, error };
  }

  /**
   * Delete a webhook
   */
  async delete(
    id: number,
    force = true,
    options?: RequestOptions
  ): Promise<ApiResult<AdminWebhook>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminWebhook>(url, options);

    return { data, error };
  }

  /**
   * Batch create/update/delete webhooks
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminWebhookCreateRequest[];
      update?: Array<AdminWebhookUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminWebhook[];
      update?: AdminWebhook[];
      delete?: AdminWebhook[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminWebhook[];
        update?: AdminWebhook[];
        delete?: AdminWebhook[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

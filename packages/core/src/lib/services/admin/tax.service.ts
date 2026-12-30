import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminTaxQueryParams,
  AdminTax,
  AdminTaxCreateRequest,
  AdminTaxUpdateRequest,
  AdminTaxClassQueryParams,
  AdminTaxClass,
  AdminTaxClassCreateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Tax Service
 *
 * Manages taxes through the WooCommerce REST API (wp-json/wc/v3/taxes)
 */
export class AdminTaxService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/taxes';

  /**
   * List taxes
   */
  list(
    params?: AdminTaxQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminTax[], AdminTaxQueryParams> {
    const request = async (
      pageParams?: AdminTaxQueryParams
    ): Promise<ApiPaginationResult<AdminTax[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<AdminTax[]>(
        url,
        options
      );
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single tax by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminTax>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminTax>(url, options);
    return { data, error };
  }

  /**
   * Create a new tax
   */
  async create(
    tax: AdminTaxCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTax>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminTax,
      AdminTaxCreateRequest
    >(url, tax, options);

    return { data, error };
  }

  /**
   * Update a tax
   */
  async update(
    id: number,
    tax: AdminTaxUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTax>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminTax,
      AdminTaxUpdateRequest
    >(url, tax, options);

    return { data, error };
  }

  /**
   * Delete a tax
   */
  async delete(
    id: number,
    force = true,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTax>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminTax>(url, options);

    return { data, error };
  }

  /**
   * Batch create/update/delete taxes
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminTaxCreateRequest[];
      update?: Array<AdminTaxUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminTax[];
      update?: AdminTax[];
      delete?: AdminTax[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminTax[];
        update?: AdminTax[];
        delete?: AdminTax[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }
}

/**
 * WooCommerce REST API Tax Classes Service
 *
 * Manages tax classes through the WooCommerce REST API (wp-json/wc/v3/taxes/classes)
 */
export class AdminTaxClassService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/taxes/classes';

  /**
   * List tax classes
   */
  async list(
    params?: AdminTaxClassQueryParams,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTaxClass[]>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminTaxClass[]>(url, options);
    return { data, error };
  }

  /**
   * Get single tax class by slug
   */
  async get(
    slug: string,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTaxClass[]>> {
    const url = `/${this.endpoint}/${slug}`;

    const { data, error } = await this.http.get<AdminTaxClass[]>(url, options);
    return { data, error };
  }

  /**
   * Create a new tax class
   */
  async create(
    taxClass: AdminTaxClassCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTaxClass>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminTaxClass,
      AdminTaxClassCreateRequest
    >(url, taxClass, options);

    return { data, error };
  }

  /**
   * Delete a tax class
   */
  async delete(
    slug: string,
    force = true,
    options?: RequestOptions
  ): Promise<ApiResult<AdminTaxClass>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${slug}?${query}`;
    const { data, error } = await this.http.delete<AdminTaxClass>(url, options);

    return { data, error };
  }
}

import { BaseService } from '../base.service.js';
import { extractPagination } from '../../utilities/common.js';
import * as qs from 'qs';
import { ApiPaginationResult, ApiResult } from '../../types/api.js';
import {
  AdminOrderQueryParams,
  AdminOrder,
  AdminOrderCreateRequest,
  AdminOrderUpdateRequest,
  AdminOrderNote,
  AdminOrderNoteCreateRequest,
  AdminOrderNoteQueryParams,
  AdminOrderReceiptRequest,
  AdminOrderReceipt,
  AdminOrderEmailTemplate,
  AdminOrderSendEmailRequest,
  AdminOrderSendDetailsRequest,
  AdminOrderStatusInfo,
  AdminOrderActionResult,
  AdminRefundQueryParams,
  AdminRefund,
  AdminRefundCreateRequest,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';
import { PaginatedRequest } from '../../extensions/paginated-request.js';

/**
 * WooCommerce REST API Orders Service
 *
 * Manages orders through the WooCommerce REST API (wp-json/wc/v3/orders)
 */
export class AdminOrderService extends BaseService {
  private readonly endpoint = 'wp-json/wc/v3/orders';

  /**
   * List orders
   */
  list(
    params?: AdminOrderQueryParams,
    options?: RequestOptions
  ): PaginatedRequest<AdminOrder[], AdminOrderQueryParams> {
    const request = async (
      pageParams?: AdminOrderQueryParams
    ): Promise<ApiPaginationResult<AdminOrder[]>> => {
      const query = pageParams
        ? qs.stringify(pageParams, { encodeValuesOnly: true })
        : '';
      const url = `/${this.endpoint}${query ? `?${query}` : ''}`;

      const { data, error, headers } = await this.http.get<AdminOrder[]>(
        url,
        options
      );
      const pagination = extractPagination(headers);

      return { data, error, pagination };
    };

    return new PaginatedRequest(request, params);
  }

  /**
   * Get single order by ID
   */
  async get(
    id: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrder>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`;

    const { data, error } = await this.http.get<AdminOrder>(url, options);
    return { data, error };
  }

  /**
   * Create a new order
   */
  async create(
    order: AdminOrderCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrder>> {
    const url = `/${this.endpoint}`;
    const { data, error } = await this.http.post<
      AdminOrder,
      AdminOrderCreateRequest
    >(url, order, options);

    return { data, error };
  }

  /**
   * Update an order
   */
  async update(
    id: number,
    order: AdminOrderUpdateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrder>> {
    const url = `/${this.endpoint}/${id}`;
    const { data, error } = await this.http.put<
      AdminOrder,
      AdminOrderUpdateRequest
    >(url, order, options);

    return { data, error };
  }

  /**
   * Delete an order
   */
  async delete(
    id: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrder>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${id}?${query}`;
    const { data, error } = await this.http.delete<AdminOrder>(url, options);

    return { data, error };
  }

  /**
   * Batch create/update/delete orders
   *
   * The response only has the operations that were sent.
   */
  async batch(
    operations: {
      create?: AdminOrderCreateRequest[];
      update?: Array<AdminOrderUpdateRequest & { id: number }>;
      delete?: number[];
    },
    options?: RequestOptions
  ): Promise<
    ApiResult<{
      create?: AdminOrder[];
      update?: AdminOrder[];
      delete?: AdminOrder[];
    }>
  > {
    const url = `/${this.endpoint}/batch`;
    const { data, error } = await this.http.post<
      {
        create?: AdminOrder[];
        update?: AdminOrder[];
        delete?: AdminOrder[];
      },
      typeof operations
    >(url, operations, options);

    return { data, error };
  }

  /**
   * List order notes. Returns every note unless `page` or `per_page` is set,
   * which needs WooCommerce 11.4+: older versions ignore them and leave
   * `pagination` empty.
   */
  async listNotes(
    orderId: number,
    params?: AdminOrderNoteQueryParams,
    options?: RequestOptions
  ): Promise<ApiPaginationResult<AdminOrderNote[]>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${orderId}/notes${query ? `?${query}` : ''}`;

    const { data, error, headers } = await this.http.get<AdminOrderNote[]>(
      url,
      options
    );
    const pagination = extractPagination(headers);

    return { data, error, pagination };
  }

  /**
   * Get single order note
   */
  async getNote(
    orderId: number,
    noteId: number,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderNote>> {
    const url = `/${this.endpoint}/${orderId}/notes/${noteId}`;
    const { data, error } = await this.http.get<AdminOrderNote>(url, options);
    return { data, error };
  }

  /**
   * Create order note
   */
  async createNote(
    orderId: number,
    note: AdminOrderNoteCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderNote>> {
    const url = `/${this.endpoint}/${orderId}/notes`;
    const { data, error } = await this.http.post<
      AdminOrderNote,
      AdminOrderNoteCreateRequest
    >(url, note, options);

    return { data, error };
  }

  /**
   * Delete order note
   */
  async deleteNote(
    orderId: number,
    noteId: number,
    force = false,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderNote>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${orderId}/notes/${noteId}?${query}`;
    const { data, error } = await this.http.delete<AdminOrderNote>(
      url,
      options
    );

    return { data, error };
  }

  /**
   * Generate order receipt
   */
  async generateReceipt(
    orderId: number,
    params?: AdminOrderReceiptRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderReceipt>> {
    const url = `/${this.endpoint}/${orderId}/receipt`;
    const { data, error } = await this.http.post<
      AdminOrderReceipt,
      AdminOrderReceiptRequest
    >(url, params || {}, options);

    return { data, error };
  }

  /**
   * Get order receipt
   */
  async getReceipt(
    orderId: number,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderReceipt>> {
    const url = `/${this.endpoint}/${orderId}/receipt`;
    const { data, error } = await this.http.get<AdminOrderReceipt>(
      url,
      options
    );

    return { data, error };
  }

  /**
   * Get available email templates for orders
   */
  async getEmailTemplates(
    orderId: number,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderEmailTemplate[]>> {
    const url = `/${this.endpoint}/${orderId}/actions/email_templates`;
    const { data, error } = await this.http.get<AdminOrderEmailTemplate[]>(
      url,
      options
    );

    return { data, error };
  }

  /**
   * Send order email
   */
  async sendEmail(
    orderId: number,
    params: AdminOrderSendEmailRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderActionResult>> {
    const url = `/${this.endpoint}/${orderId}/actions/send_email`;
    const { data, error } = await this.http.post<
      AdminOrderActionResult,
      AdminOrderSendEmailRequest
    >(url, params, options);

    return { data, error };
  }

  /**
   * Send order details via email
   */
  async sendOrderDetails(
    orderId: number,
    params?: AdminOrderSendDetailsRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderActionResult>> {
    const url = `/${this.endpoint}/${orderId}/actions/send_order_details`;
    const { data, error } = await this.http.post<
      AdminOrderActionResult,
      AdminOrderSendDetailsRequest
    >(url, params || {}, options);

    return { data, error };
  }

  /**
   * Get the registered order statuses (slug and name)
   */
  async getStatuses(
    options?: RequestOptions
  ): Promise<ApiResult<AdminOrderStatusInfo[]>> {
    const url = `/wp-json/wc/v3/orders/statuses`;
    const { data, error } = await this.http.get<AdminOrderStatusInfo[]>(
      url,
      options
    );

    return { data, error };
  }

  /**
   * List refunds for a specific order
   */
  async listRefunds(
    orderId: number,
    params?: AdminRefundQueryParams,
    options?: RequestOptions
  ): Promise<ApiResult<AdminRefund[]>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${orderId}/refunds${
      query ? `?${query}` : ''
    }`;
    const { data, error } = await this.http.get<AdminRefund[]>(url, options);
    return { data, error };
  }

  /**
   * Get a specific refund for an order
   */
  async getRefund(
    orderId: number,
    refundId: number,
    params?: { context?: 'view' | 'edit' },
    options?: RequestOptions
  ): Promise<ApiResult<AdminRefund>> {
    const query = params
      ? qs.stringify(params, { encodeValuesOnly: true })
      : '';
    const url = `/${this.endpoint}/${orderId}/refunds/${refundId}${
      query ? `?${query}` : ''
    }`;
    const { data, error } = await this.http.get<AdminRefund>(url, options);
    return { data, error };
  }

  /**
   * Create a refund for an order
   */
  async createRefund(
    orderId: number,
    refund: AdminRefundCreateRequest,
    options?: RequestOptions
  ): Promise<ApiResult<AdminRefund>> {
    const url = `/${this.endpoint}/${orderId}/refunds`;
    const { data, error } = await this.http.post<
      AdminRefund,
      AdminRefundCreateRequest
    >(url, refund, options);
    return { data, error };
  }

  /**
   * Delete a refund from an order
   */
  async deleteRefund(
    orderId: number,
    refundId: number,
    force = true,
    options?: RequestOptions
  ): Promise<ApiResult<AdminRefund>> {
    const query = qs.stringify({ force }, { encodeValuesOnly: true });
    const url = `/${this.endpoint}/${orderId}/refunds/${refundId}?${query}`;
    const { data, error } = await this.http.delete<AdminRefund>(url, options);
    return { data, error };
  }
}

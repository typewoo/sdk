import { BaseService } from '../base.service.js';
import { ApiResult } from '../../types/api.js';
import {
  CartExtensionsRequest,
  CartExtensionsResponse,
} from '../../types/index.js';
import { RequestOptions } from '../../types/request.js';

/**
 * Cart Extensions API
 *
 * The cart extensions API allows third-party plugins to store and retrieve data during the cart and checkout processes.
 */
export class CartExtensionsService extends BaseService {
  private readonly endpoint = 'wp-json/wc/store/v1/cart/extensions';

  /**
   * Store Extension Data
   * Passes data to the callback a third-party extension registered for the
   * namespace. Fails if no extension registered one.
   * @param params - Extension namespace and the data to pass to it
   * @returns {CartExtensionsResponse} - The cart, recalculated after the extension ran
   */
  async store(
    params: CartExtensionsRequest,
    options?: RequestOptions
  ): Promise<ApiResult<CartExtensionsResponse>> {
    const url = `/${this.endpoint}`;

    this.events.emit('cart:extensions:loading', true);
    this.events.emit('cart:extensions:request:start');

    const { data, error } = await this.http.post<
      CartExtensionsResponse,
      CartExtensionsRequest
    >(url, params, options);

    this.events.emitIf(!!data, 'cart:extensions:request:success');
    this.events.emitIf(!!error, 'cart:extensions:request:error', { error });
    this.events.emitIf(!!data, 'cart:updated', data);
    this.events.emit('cart:extensions:loading', false);

    return { data, error };
  }
}

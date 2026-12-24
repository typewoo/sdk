import type {
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import { ResolvedSdkConfig } from '../configs/sdk.config.js';
import { SdkState } from '../types/sdk.state.js';
import { EventBus } from '../bus/event.bus.js';
import { SdkEvent } from '../sdk.events.js';
import { saveNonce } from './nonce.interceptor.js';
import { saveCartToken } from './cart.token.interceptor.js';

type RetriableConfig = InternalAxiosRequestConfig & { _nonceRetry?: boolean };

const NONCE_ERRORS = [
  'woocommerce_rest_missing_nonce', // 401
  'woocommerce_rest_invalid_nonce', // 403
];

/**
 * Whether WooCommerce refused a request because of its nonce. This never means
 * that a login has expired: that is checked first and has its own error codes.
 */
export const isNonceError = (error: unknown): boolean => {
  const data = (error as { response?: AxiosResponse } | undefined)?.response
    ?.data;
  return NONCE_ERRORS.includes(data?.code);
};

/**
 * Repeats a request, once, when WooCommerce refused it because of its nonce.
 *
 * A visitor whose first request changes the cart has no nonce or cart token
 * yet, and a stored nonce expires. The answer that refuses the request carries
 * new ones, so they are stored and the request is sent again with them.
 *
 * Must be added after the nonce and cart token interceptors and before the one
 * that refreshes the access token.
 */
export const addNonceRetryInterceptor = (
  client: AxiosInstance,
  config: ResolvedSdkConfig,
  state: SdkState,
  events: EventBus<SdkEvent>
) => {
  client.interceptors.response.use(undefined, async (error) => {
    const request: RetriableConfig | undefined = error?.config;
    if (!request || request._nonceRetry || !isNonceError(error)) {
      return Promise.reject(error);
    }

    const { headers } = error.response as AxiosResponse;
    const hasNonce = await saveNonce(headers['nonce'], config, state, events);
    const hasCartToken =
      (await hasNewerCartToken(request, config, state)) ||
      (await saveCartToken(headers['cart-token'], config, state, events));

    if (!hasNonce && !hasCartToken) return Promise.reject(error);

    const retry: RetriableConfig = { ...request, _nonceRetry: true };
    return client.request(retry);
  });
};

/**
 * Whether another request has stored a cart token since this one was sent.
 * That cart may already hold items, so it must not be replaced.
 */
const hasNewerCartToken = async (
  request: InternalAxiosRequestConfig,
  config: ResolvedSdkConfig,
  state: SdkState
): Promise<boolean> => {
  if (config.cartToken?.disabled) return false;

  const storage = config.cartToken?.storage;
  const current = storage ? await storage.get() : state.cartToken;
  return !!current && current !== request.headers['cart-token'];
};

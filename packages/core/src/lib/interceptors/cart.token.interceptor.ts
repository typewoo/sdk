import { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { ResolvedSdkConfig } from '../configs/sdk.config.js';
import { SdkState } from '../types/sdk.state.js';
import { EventBus } from '../bus/event.bus.js';
import { SdkEvent } from '../sdk.events.js';

/**
 * Stores a cart token that the store sent.
 *
 * @returns Whether there was a cart token to store
 */
export const saveCartToken = async (
  cartToken: string | undefined,
  config: ResolvedSdkConfig,
  state: SdkState,
  events: EventBus<SdkEvent>
): Promise<boolean> => {
  if (config.cartToken?.disabled || !cartToken) return false;

  state.cartToken = cartToken;
  await config.cartToken?.storage?.set(cartToken);
  events.emit('cart:token:changed', cartToken);
  return true;
};

export const addCartTokenInterceptors = (
  client: AxiosInstance,
  config: ResolvedSdkConfig,
  state: SdkState,
  events: EventBus<SdkEvent>
) => {
  const cartTokenStorage = config.cartToken?.storage;

  // Add interceptor for cart token
  client.interceptors.request.use(
    async (axiosConfig: InternalAxiosRequestConfig) => {
      if (config.cartToken?.disabled) return axiosConfig;

      const cartToken = cartTokenStorage
        ? await cartTokenStorage.get()
        : state.cartToken;

      if (!cartToken) return axiosConfig;

      axiosConfig.headers['cart-token'] = cartToken;
      return axiosConfig;
    },
    (error: AxiosError | Error) => {
      return Promise.reject(error);
    }
  );

  client.interceptors.response.use(async (response) => {
    await saveCartToken(response.headers['cart-token'], config, state, events);
    return response;
  });
};

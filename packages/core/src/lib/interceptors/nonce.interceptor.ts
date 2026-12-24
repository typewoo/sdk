import { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { ResolvedSdkConfig } from '../configs/sdk.config.js';
import { SdkState } from '../types/sdk.state.js';
import { EventBus } from '../bus/event.bus.js';
import { SdkEvent } from '../sdk.events.js';

/**
 * Stores a nonce that the store sent.
 *
 * @returns Whether there was a nonce to store
 */
export const saveNonce = async (
  nonce: string | undefined,
  config: ResolvedSdkConfig,
  state: SdkState,
  events: EventBus<SdkEvent>
): Promise<boolean> => {
  if (config.nonce?.disabled || !nonce) return false;

  state.nonce = nonce;
  await config.nonce?.storage?.set(nonce);
  events.emit('nonce:changed', nonce);
  return true;
};

export const addNonceInterceptors = (
  client: AxiosInstance,
  config: ResolvedSdkConfig,
  state: SdkState,
  events: EventBus<SdkEvent>
) => {
  const nonceStorage = config.nonce?.storage;

  client.interceptors.request.use(
    async (axiosConfig: InternalAxiosRequestConfig) => {
      if (config.nonce?.disabled) return axiosConfig;

      const nonce = nonceStorage ? await nonceStorage.get() : state.nonce;

      if (!nonce) return axiosConfig;

      axiosConfig.headers['nonce'] = nonce;
      return axiosConfig;
    },
    (error: AxiosError | Error) => {
      return Promise.reject(error);
    }
  );

  client.interceptors.response.use(async (response) => {
    await saveNonce(response.headers['nonce'], config, state, events);
    return response;
  });
};

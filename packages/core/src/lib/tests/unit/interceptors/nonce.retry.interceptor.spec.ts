import { describe, it, expect, vi } from 'vitest';
import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { createTypewoo } from '../../../sdk.js';
import type { SdkConfig } from '../../../configs/sdk.config.js';
import { memoryStorageProvider } from '../../../storage/auth.storage.js';

const ADD_ITEM = '/wp-json/wc/store/v1/cart/add-item';

interface Answer {
  status: number;
  code?: string;
  headers?: Record<string, string>;
}

interface Sent {
  url?: string;
  nonce: unknown;
  cartToken: unknown;
  authorization: unknown;
  body: unknown;
}

/**
 * A store that answers each request through `answer`, so the real interceptor
 * chain runs without a network. Like a real one, it fails with an AxiosError.
 */
function fakeStore(answer: (sent: Sent, count: number) => Answer) {
  const requests: Sent[] = [];
  const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    const sent: Sent = {
      url: config.url,
      nonce: config.headers.get('nonce') ?? undefined,
      cartToken: config.headers.get('cart-token') ?? undefined,
      authorization: config.headers.get('Authorization') ?? undefined,
      body: config.data ? JSON.parse(config.data) : undefined,
    };
    requests.push(sent);
    const { status, code, headers = {} } = answer(sent, requests.length);
    const response: AxiosResponse = {
      data: code ? { code, message: code, data: { status } } : { ok: true },
      status,
      statusText: '',
      headers,
      config,
    };
    if (status >= 400) {
      throw new AxiosError(code, undefined, config, undefined, response);
    }
    return response;
  };
  return { requests, adapter };
}

/** WooCommerce lets a cart write through with a cart token or a valid nonce. */
const wooCommerce = (sent: Sent): Answer => {
  const headers = { nonce: 'fresh-nonce', 'cart-token': 'fresh-cart' };
  if (sent.cartToken === 'fresh-cart' || sent.nonce === 'fresh-nonce') {
    return { status: 200, headers };
  }
  return sent.nonce
    ? { status: 403, code: 'woocommerce_rest_invalid_nonce', headers }
    : { status: 401, code: 'woocommerce_rest_missing_nonce', headers };
};

function makeSdk(adapter: AxiosAdapter, config: Partial<SdkConfig> = {}) {
  return createTypewoo({
    baseUrl: 'https://store.test',
    suppressStorageWarnings: true,
    axiosConfig: { adapter },
    nonce: { storage: memoryStorageProvider() },
    cartToken: { storage: memoryStorageProvider() },
    auth: {
      accessToken: { storage: memoryStorageProvider() },
      refreshToken: { storage: memoryStorageProvider() },
    },
    ...config,
  });
}

const item = { id: 12, quantity: 1 };

describe('a cart write that WooCommerce refuses because of the nonce', () => {
  it('succeeds when it is the first request of a visitor', async () => {
    const { requests, adapter } = fakeStore(wooCommerce);
    const sdk = makeSdk(adapter);

    const { data, error } = await sdk.http.post(ADD_ITEM, item);

    expect(error).toBeUndefined();
    expect(data).toEqual({ ok: true });
    expect(requests).toHaveLength(2);
    expect(requests[1]).toMatchObject({
      url: ADD_ITEM,
      nonce: 'fresh-nonce',
      cartToken: 'fresh-cart',
      body: item,
    });
  });

  it('succeeds when the stored nonce has expired', async () => {
    const { requests, adapter } = fakeStore(wooCommerce);
    const nonce = memoryStorageProvider();
    await nonce.set('old-nonce');
    const sdk = makeSdk(adapter, { nonce: { storage: nonce } });

    const { error } = await sdk.http.post(ADD_ITEM, item);

    expect(error).toBeUndefined();
    expect(requests.map((r) => r.nonce)).toEqual(['old-nonce', 'fresh-nonce']);
    expect(await nonce.get()).toBe('fresh-nonce');
  });

  it('is repeated only once, and shows what WooCommerce said', async () => {
    const { requests, adapter } = fakeStore(() => ({
      status: 401,
      code: 'woocommerce_rest_missing_nonce',
      headers: { nonce: 'fresh-nonce', 'cart-token': 'fresh-cart' },
    }));

    const { error } = await makeSdk(adapter).http.post(ADD_ITEM, item);

    expect(error?.code).toBe('woocommerce_rest_missing_nonce');
    expect(requests).toHaveLength(2);
  });

  it('is not repeated when the answer brings nothing new to send', async () => {
    const { requests, adapter } = fakeStore(() => ({
      status: 401,
      code: 'woocommerce_rest_missing_nonce',
    }));

    const { error } = await makeSdk(adapter).http.post(ADD_ITEM, item);

    expect(error?.code).toBe('woocommerce_rest_missing_nonce');
    expect(requests).toHaveLength(1);
  });

  it('is not repeated when the app handles nonce and cart token itself', async () => {
    const { requests, adapter } = fakeStore(wooCommerce);
    const sdk = makeSdk(adapter, {
      nonce: { disabled: true },
      cartToken: { disabled: true },
    });

    const { error } = await sdk.http.post(ADD_ITEM, item);

    expect(error?.code).toBe('woocommerce_rest_missing_nonce');
    expect(requests).toHaveLength(1);
  });

  it('keeps a logged-in customer logged in', async () => {
    const { requests, adapter } = fakeStore(wooCommerce);
    const accessToken = memoryStorageProvider();
    const refreshToken = memoryStorageProvider();
    await accessToken.set('access');
    await refreshToken.set('refresh');
    const sdk = makeSdk(adapter, {
      auth: {
        accessToken: { storage: accessToken },
        refreshToken: { storage: refreshToken },
      },
    });
    await sdk.ready;
    const authChanged = vi.fn();
    sdk.events.on('auth:changed', authChanged);

    const { error } = await sdk.http.post(ADD_ITEM, item);

    expect(error).toBeUndefined();
    expect(requests.map((r) => r.url)).toEqual([ADD_ITEM, ADD_ITEM]);
    expect(requests[1].authorization).toBe('Bearer access');
    expect(await refreshToken.get()).toBe('refresh');
    expect(sdk.state.authenticated).toBe(true);
    expect(authChanged).not.toHaveBeenCalled();
  });

  it('keeps the cart that another request got in the meantime', async () => {
    const cartToken = memoryStorageProvider();
    const { requests, adapter } = fakeStore((sent, count) => {
      if (count > 1) return { status: 200 };
      void cartToken.set('cart-of-the-other-request');
      return wooCommerce(sent);
    });
    const sdk = makeSdk(adapter, { cartToken: { storage: cartToken } });

    await sdk.http.post(ADD_ITEM, item);

    expect(requests[1].cartToken).toBe('cart-of-the-other-request');
  });

  it('tells the app about the new nonce and cart token once', async () => {
    const { adapter } = fakeStore((sent, count) =>
      count > 1 ? { status: 200 } : wooCommerce(sent)
    );
    const sdk = makeSdk(adapter);
    const nonceChanged = vi.fn();
    const cartTokenChanged = vi.fn();
    sdk.events.on('nonce:changed', nonceChanged);
    sdk.events.on('cart:token:changed', cartTokenChanged);

    await sdk.http.post(ADD_ITEM, item);

    expect(nonceChanged.mock.calls).toEqual([['fresh-nonce']]);
    expect(cartTokenChanged.mock.calls).toEqual([['fresh-cart']]);
  });
});

describe('other refusals', () => {
  it('still refreshes the login when the access token has expired', async () => {
    const { requests, adapter } = fakeStore((sent) =>
      sent.url === ADD_ITEM
        ? { status: 401, code: 'typewoo_jwt.expired' }
        : { status: 401, code: 'typewoo_jwt.refresh_expired' }
    );
    const refreshToken = memoryStorageProvider();
    await refreshToken.set('refresh');
    const sdk = makeSdk(adapter, {
      auth: {
        accessToken: { storage: memoryStorageProvider() },
        refreshToken: { storage: refreshToken },
      },
    });

    await sdk.http.post(ADD_ITEM, item);

    expect(requests).toHaveLength(2);
    expect(requests[1].url).toContain('/wp-json/typewoo/v1/auth/refresh');
  });

  it('does not repeat a request that is refused for another reason', async () => {
    const { requests, adapter } = fakeStore(() => ({
      status: 403,
      code: 'woocommerce_rest_cart_error',
      headers: { nonce: 'fresh-nonce', 'cart-token': 'fresh-cart' },
    }));

    const { error } = await makeSdk(adapter).http.post(ADD_ITEM, item);

    expect(error?.code).toBe('woocommerce_rest_cart_error');
    expect(requests).toHaveLength(1);
  });
});

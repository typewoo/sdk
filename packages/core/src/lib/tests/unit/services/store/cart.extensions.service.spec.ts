import { describe, it, expect, expectTypeOf, vi, beforeEach } from 'vitest';
import { makeTestDeps } from '../../../helpers/make-test-deps.js';

vi.mock('../../../../http/http.js', () => ({
  doGet: vi.fn(),
  doPost: vi.fn(),
  doPut: vi.fn(),
  doDelete: vi.fn(),
}));
vi.mock('../../../../utilities/common.js', () => ({
  extractPagination: vi.fn(),
}));

import { doPost } from '../../../../http/http.js';
import { CartExtensionsService } from '../../../../services/store/cart.extensions.service.js';
import type { CartResponse } from '../../../../types/index.js';

const doPostMock = vi.mocked(doPost);

describe('CartExtensionsService (store)', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('store()', () => {
    it('POSTs to /wc/store/v1/cart/extensions', async () => {
      const { state, config, events, http } = makeTestDeps();
      const svc = new CartExtensionsService(state, config, events, http);
      doPostMock.mockResolvedValueOnce({
        data: { items: [], fees: [] },
        error: undefined,
      });

      const result = await svc.store({ namespace: 'my-plugin', data: {} });
      expect(doPostMock.mock.calls[0][0]).toContain(
        '/wp-json/wc/store/v1/cart/extensions'
      );
      expect(result.data).toEqual({ items: [], fees: [] });
      // WooCommerce responds with the recalculated cart.
      expectTypeOf(result.data).toEqualTypeOf<CartResponse | undefined>();
    });

    it('emits cart:updated with the returned cart', async () => {
      const { state, config, events, http } = makeTestDeps();
      const svc = new CartExtensionsService(state, config, events, http);
      const cart = { items: [], fees: [] };
      doPostMock.mockResolvedValueOnce({ data: cart, error: undefined });
      const onUpdated = vi.fn();
      events.on('cart:updated', onUpdated);

      await svc.store({ namespace: 'my-plugin', data: {} });

      expect(onUpdated.mock.calls).toEqual([[cart]]);
    });

    it('returns error when store fails', async () => {
      const { state, config, events, http } = makeTestDeps();
      const svc = new CartExtensionsService(state, config, events, http);
      doPostMock.mockResolvedValueOnce({
        data: undefined,
        error: {
          code: 'rest_forbidden',
          message: 'Forbidden',
          data: { status: 403 },
          details: {},
        },
      });

      const onUpdated = vi.fn();
      events.on('cart:updated', onUpdated);

      const result = await svc.store({ namespace: 'my-plugin', data: {} });
      expect(result.error).toBeDefined();
      expect(onUpdated).not.toHaveBeenCalled();
    });
  });
});

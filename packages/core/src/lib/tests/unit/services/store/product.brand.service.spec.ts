import { describe, it, expect, vi, beforeEach } from 'vitest';
import { makeTestDeps } from '../../../helpers/make-test-deps.js';

vi.mock('../../../../http/http.js', () => ({
  doGet: vi.fn(),
  doPost: vi.fn(),
  doPut: vi.fn(),
  doDelete: vi.fn(),
}));
vi.mock('../../../../utilities/common.js', () => ({
  extractPagination: vi
    .fn()
    .mockReturnValue({ total: 3, totalPages: 1, currentPage: 1, perPage: 10 }),
}));

import { doGet } from '../../../../http/http.js';
import { ProductBrandService } from '../../../../services/store/product.brand.service.js';

const doGetMock = vi.mocked(doGet);

describe('ProductBrandService (store)', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('list()', () => {
    it('returns a PaginatedRequest', () => {
      const { state, config, events, http } = makeTestDeps();
      expect(
        typeof new ProductBrandService(state, config, events, http).list().then
      ).toBe('function');
    });

    it('calls GET /wc/store/v1/products/brands', async () => {
      const { state, config, events, http } = makeTestDeps();
      const svc = new ProductBrandService(state, config, events, http);
      doGetMock.mockResolvedValueOnce({
        data: [],
        headers: {},
        error: undefined,
      });

      const result = await svc.list();
      expect(doGetMock.mock.calls[0][0]).toContain(
        '/wp-json/wc/store/v1/products/brands'
      );
      expect(result.pagination?.total).toBe(3);
    });

    it('sends the brand filters', async () => {
      const { state, config, events, http } = makeTestDeps();
      const svc = new ProductBrandService(state, config, events, http);
      doGetMock.mockResolvedValueOnce({ data: [], headers: {} });

      await svc.list({ search: 'acme', hide_empty: false, per_page: 5 });
      expect(doGetMock.mock.calls[0][0]).toBe(
        '/wp-json/wc/store/v1/products/brands?search=acme&hide_empty=false&per_page=5'
      );
    });

    it('returns error when list fails', async () => {
      const { state, config, events, http } = makeTestDeps();
      const svc = new ProductBrandService(state, config, events, http);
      doGetMock.mockResolvedValueOnce({
        data: undefined,
        error: {
          code: 'rest_forbidden',
          message: 'Forbidden',
          data: { status: 403 },
          details: {},
        },
        headers: {},
      });

      const result = await svc.list();
      expect(result.error).toBeDefined();
    });
  });

  describe('single()', () => {
    it('calls GET /wc/store/v1/products/brands/{id}', async () => {
      const { state, config, events, http } = makeTestDeps();
      const svc = new ProductBrandService(state, config, events, http);
      doGetMock.mockResolvedValueOnce({
        data: { id: 5, name: 'Nike' },
        error: undefined,
      });

      const result = await svc.single(5);
      expect(doGetMock.mock.calls[0][0]).toContain(
        '/wp-json/wc/store/v1/products/brands/5'
      );
      expect(result.data).toBeDefined();
    });
  });
});

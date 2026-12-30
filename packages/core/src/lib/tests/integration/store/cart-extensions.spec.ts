import { beforeAll, describe, expect, it } from 'vitest';
import { createTypewoo } from '../../../../index.js';
import type { TypewooClient } from '../../../../index.js';
import { CartExtensionsResponseSchema } from '../../../types/store/cart-extensions/cart.extensions.schema.js';
import { getWpUrl } from '../../helpers/integration-config.js';

// Registered in the test store by
// infra/wordpress/mu-plugins/typewoo-test-cart-extension.php.
const NAMESPACE = 'typewoo-test';

let sdk: TypewooClient;
let productId: number;

beforeAll(async () => {
  sdk = createTypewoo({ baseUrl: getWpUrl() });

  // Oldest first: other suites create and delete products meanwhile.
  const { data } = await sdk.store.products.list({
    type: 'simple',
    orderby: 'id',
    order: 'asc',
  });
  const product = data?.find(
    (p) => p.is_purchasable && !p.has_options && p.is_in_stock
  );
  if (!product) throw new Error('The test store has no purchasable product.');
  productId = product.id;

  const { error } = await sdk.store.cart.add({ id: productId, quantity: 1 });
  if (error) throw new Error(`Could not fill the cart: ${error.message}`);
});

describe('Store Cart Extensions — integration', () => {
  it('returns the cart, recalculated after the extension ran', async () => {
    const { data, error } = await sdk.store.cartExtensions.store({
      namespace: NAMESPACE,
      data: { fee: 5 },
    });

    expect(error).toBeUndefined();
    expect(data?.items.map((item) => item.id)).toEqual([productId]);
    expect(data?.fees).toMatchObject([
      { key: 'typewoo-test-fee', totals: { total: '500' } },
    ]);
  });

  it('matches CartExtensionsResponseSchema', async () => {
    const { data } = await sdk.store.cartExtensions.store({
      namespace: NAMESPACE,
      data: { fee: 5 },
    });

    const parsed = CartExtensionsResponseSchema.safeParse(data);
    expect(parsed.error?.issues).toBeUndefined();
  });

  it('returns an error for a namespace no extension registered', async () => {
    const { data, error } = await sdk.store.cartExtensions.store({
      namespace: 'not-registered',
      data: {},
    });

    expect(data).toBeUndefined();
    expect(error?.code).toBe('woocommerce_rest_cart_extensions_error');
  });
});

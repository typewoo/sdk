import { beforeEach, describe, expect, it } from 'vitest';
import type { TypewooClient } from '../../../../index.js';
import { createGuest, ok } from '../../helpers/live-clients.js';

// Products and coupon come from infra/wordpress/scripts/seed-response-fixtures.php.
const COUPON = 'typewoo-fixture';

let sdk: TypewooClient;
let productId = 0;

beforeEach(async () => {
  sdk = createGuest();
  const product = await ok(
    sdk.store.products.single({ slug: 'fixture-product' })
  );
  productId = product.id;
});

describe('Store cart changes — integration', () => {
  it('adds, changes and removes an item', async () => {
    const added = await ok(sdk.store.cart.add({ id: productId, quantity: 1 }));
    const { key } = added.items[0];

    const updated = await ok(sdk.store.cart.update(key, 3));
    expect(updated.items[0].quantity).toBe(3);

    const removed = await ok(sdk.store.cart.remove(key));
    expect(removed.items).toEqual([]);
  });

  it('adds, changes and removes an item through /cart/items', async () => {
    const added = await ok(
      sdk.store.cartItems.add({ id: productId, quantity: 1 })
    );
    expect((await ok(sdk.store.cartItems.single(added.key))).id).toBe(
      productId
    );

    const updated = await ok(sdk.store.cartItems.update(added.key, 2));
    expect(updated.quantity).toBe(2);

    await ok(sdk.store.cartItems.remove(added.key));
    expect(await ok(sdk.store.cartItems.list())).toEqual([]);
  });

  it('adds a variation', async () => {
    const variable = await ok(
      sdk.store.products.single({ slug: 'fixture-variable-product' })
    );
    const cart = await ok(
      sdk.store.cart.add({
        id: variable.id,
        quantity: 1,
        variation: [{ attribute: 'pa_size', value: 'large' }],
      })
    );
    expect(cart.items[0].variation).toEqual([
      expect.objectContaining({ value: 'Large' }),
    ]);
    expect((await ok(sdk.store.cartItems.list())).length).toBe(1);
  });

  it('applies and removes a coupon', async () => {
    await ok(sdk.store.cart.add({ id: productId, quantity: 1 }));

    const withCoupon = await ok(sdk.store.cart.applyCoupon(COUPON));
    expect(withCoupon.coupons.map((c) => c.code)).toEqual([COUPON]);

    const without = await ok(sdk.store.cart.removeCoupon(COUPON));
    expect(without.coupons).toEqual([]);
  });

  it('applies and removes a coupon through /cart/coupons', async () => {
    await ok(sdk.store.cart.add({ id: productId, quantity: 1 }));

    expect((await ok(sdk.store.cartCoupons.add(COUPON))).code).toBe(COUPON);
    expect((await ok(sdk.store.cartCoupons.list())).length).toBe(1);
    expect((await ok(sdk.store.cartCoupons.single(COUPON))).code).toBe(COUPON);
    await ok(sdk.store.cartCoupons.delete(COUPON));
    expect(await ok(sdk.store.cartCoupons.list())).toEqual([]);

    await ok(sdk.store.cartCoupons.add(COUPON));
    expect(await ok(sdk.store.cartCoupons.clear())).toEqual([]);
  });

  it('sets the address and picks a shipping rate', async () => {
    await ok(sdk.store.cart.add({ id: productId, quantity: 1 }));

    const cart = await ok(
      sdk.store.cart.updateCustomer({
        shipping_address: { country: 'GR', city: 'Athens', postcode: '10563' },
      })
    );
    expect(cart.shipping_address.city).toBe('Athens');

    const [shippingPackage] = cart.shipping_rates;
    const rate = shippingPackage.shipping_rates[0];
    const chosen = await ok(
      sdk.store.cart.selectShippingRate(
        Number(shippingPackage.package_id),
        rate.rate_id
      )
    );
    expect(
      chosen.shipping_rates[0].shipping_rates.find((r) => r.selected)?.rate_id
    ).toBe(rate.rate_id);
  });

  it('reports what is wrong with the cart', async () => {
    await ok(sdk.store.cart.add({ id: productId, quantity: 1 }));
    const cart = await ok(
      sdk.store.cartExtensions.store({
        namespace: 'typewoo-test',
        data: { error: 'Test problem' },
      })
    );
    expect(cart.errors).toEqual([
      { code: 'typewoo_test', message: 'Test problem' },
    ]);
  });

  it('runs several requests in one batch', async () => {
    await ok(sdk.store.cart.get());
    const { responses } = await ok(
      sdk.store.batch.execute({
        requests: [
          {
            path: '/wc/store/v1/cart/add-item',
            body: { id: productId, quantity: 1 },
          },
          {
            path: '/wc/store/v1/cart/add-item',
            body: { id: productId, quantity: 2 },
          },
        ],
      })
    );
    expect(responses.length).toBe(2);
  });
});

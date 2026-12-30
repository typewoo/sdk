import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TypewooClient } from '../../../../index.js';
import { createAdmin, createGuest, ok } from '../../helpers/live-clients.js';

const EMAIL = 'pay-for-order@example.com';
const address = {
  first_name: 'Test',
  last_name: 'Customer',
  company: '',
  address_1: 'Syntagma Square 1',
  address_2: '',
  city: 'Athens',
  state: 'I',
  postcode: '10563',
  country: 'GR',
};

let admin: TypewooClient;
let guest: TypewooClient;
let productId = 0;
const orderIds: number[] = [];

beforeAll(async () => {
  admin = createAdmin();
  guest = createGuest();
  productId = (
    await ok(guest.store.products.single({ slug: 'fixture-product' }))
  ).id;
});

afterAll(async () => {
  for (const id of orderIds) await admin.admin.orders.delete(id, true);
});

describe('Store checkout and orders — integration', () => {
  it('saves checkout data before the order is placed', async () => {
    await ok(guest.store.cart.add({ id: productId, quantity: 1 }));
    const checkout = await ok(
      guest.store.checkout.update(
        { payment_method: 'cod', order_notes: 'Ring twice' },
        true
      )
    );
    orderIds.push(checkout.order_id);
    expect(checkout.payment_method).toBe('cod');
  });

  it('lets a guest read and pay for a pending order', async () => {
    const [product] = await ok(
      admin.admin.products.list({ sku: 'typewoo-fixture-variable' })
    );
    const [variation] = await ok(
      admin.admin.products.listVariations(product.id)
    );
    const order = await ok(
      admin.admin.orders.create({
        status: 'pending',
        billing: { ...address, email: EMAIL, phone: '2100000000' },
        shipping: address,
        line_items: [
          {
            product_id: productId,
            quantity: 1,
            meta_data: [{ key: 'Engraving', value: 'Typewoo' }],
          },
          { product_id: variation.id, quantity: 1 },
        ],
        coupon_lines: [{ code: 'typewoo-fixture' }],
        fee_lines: [{ name: 'Gift wrap', total: '5' }],
      })
    );
    orderIds.push(order.id);

    const seen = await ok(
      guest.store.orders.get(order.order_key, String(order.id), EMAIL)
    );
    expect(seen.id).toBe(order.id);

    const paid = await ok(
      guest.store.checkoutOrder.order(order.id, {
        key: order.order_key,
        billing_email: EMAIL,
        billing_address: { ...address, email: EMAIL, phone: '2100000000' },
        shipping_address: address,
        payment_method: 'cod',
      })
    );
    expect(paid.order_id).toBe(order.id);
    expect(paid.payment_result?.payment_status).toBe('success');
  });

  it('reports why a failed order cannot be paid', async () => {
    const order = await ok(
      admin.admin.orders.create({
        status: 'failed',
        billing: { ...address, email: EMAIL, phone: '2100000000' },
        line_items: [{ product_id: productId, quantity: 100000 }],
      })
    );
    orderIds.push(order.id);

    const seen = await ok(
      guest.store.orders.get(order.order_key, String(order.id), EMAIL)
    );
    expect(seen.errors.map((e) => e.code)).toEqual([
      'woocommerce_rest_out_of_stock',
    ]);
  });
});

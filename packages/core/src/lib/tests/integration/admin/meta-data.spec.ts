import { describe, expect, it } from 'vitest';
import { createAdmin, ok } from '../../helpers/live-clients.js';

const { admin } = createAdmin();

/** Plugins store lists and objects in the metadata, not only text. */
const meta_data = [{ key: 'typewoo_test', value: { nested: ['a', 'b'] } }];
/** WordPress adds an ID, and more metadata of its own. */
const stored = expect.objectContaining(meta_data[0]);

describe('Admin metadata — integration', () => {
  it('keeps an object in the metadata of an order', async () => {
    const order = await ok(admin.orders.create({ meta_data }));
    try {
      expect(order.meta_data).toContainEqual(stored);
    } finally {
      await ok(admin.orders.delete(order.id, true));
    }
  });

  it('keeps an object in the metadata of a customer', async () => {
    const email = `meta-${Date.now()}@example.com`;
    const customer = await ok(admin.customers.create({ email, meta_data }));
    try {
      expect(customer.meta_data).toContainEqual(stored);
    } finally {
      await ok(admin.customers.delete(customer.id, true));
    }
  });
});

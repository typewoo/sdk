import { afterAll, describe, expect, it } from 'vitest';
import { createAdmin, ok } from '../../helpers/live-clients.js';

const { admin } = createAdmin();
const unique = Date.now();

type Item = { id: number };
type Batch = { create?: unknown[]; update?: unknown[]; delete?: unknown[] };

const ids = (items: unknown[] | undefined) =>
  (items as Item[]).map((item) => item.id);

/** Creates, updates and deletes one item, each through the batch endpoint. */
async function roundTrip(
  batch: (operations: {
    create?: never[];
    update?: never[];
    delete?: number[];
  }) => Parameters<typeof ok<Batch>>[0],
  item: object,
  change: object
) {
  const created = await ok(batch({ create: [item as never] }));
  // Only what was sent is in the answer.
  expect(Object.keys(created)).toEqual(['create']);
  const [id] = ids(created.create);
  expect(id).toBeGreaterThan(0);

  const updated = await ok(batch({ update: [{ id, ...change } as never] }));
  expect(ids(updated.update)).toEqual([id]);

  const deleted = await ok(batch({ delete: [id] }));
  expect(deleted.delete?.length).toBe(1);
}

describe('Admin batch endpoints — integration', () => {
  const name = `Batch ${unique}`;
  const renamed = { name: `${name} renamed` };

  it('coupons', () =>
    roundTrip(
      (o) => admin.coupons.batch(o),
      { code: `batch-${unique}`, amount: '5' },
      { amount: '6' }
    ));

  it('customers', () =>
    roundTrip(
      (o) => admin.customers.batch(o),
      { email: `batch-${unique}@example.com`, username: `batch-${unique}` },
      { first_name: 'Batch' }
    ));

  it('orders', () =>
    roundTrip(
      (o) => admin.orders.batch(o),
      { status: 'pending' },
      { customer_note: 'Batch' }
    ));

  it('products', () =>
    roundTrip((o) => admin.products.batch(o), { name }, renamed));

  it('product attributes', () =>
    roundTrip(
      (o) => admin.productAttributes.batch(o),
      { name, slug: `batch-${unique}` },
      renamed
    ));

  it('product brands', () =>
    roundTrip((o) => admin.productBrands.batch(o), { name }, renamed));

  it('product categories', () =>
    roundTrip((o) => admin.productCategories.batch(o), { name }, renamed));

  it('product tags', () =>
    roundTrip((o) => admin.productTags.batch(o), { name }, renamed));

  it('shipping classes', () =>
    roundTrip((o) => admin.shippingClasses.batch(o), { name }, renamed));

  it('taxes', () =>
    roundTrip(
      (o) => admin.taxes.batch(o),
      { country: 'FR', rate: '20.0000', name },
      renamed
    ));

  it('webhooks', () =>
    roundTrip(
      (o) => admin.webhooks.batch(o),
      {
        name,
        topic: 'order.created',
        delivery_url: 'http://localhost/hook',
        status: 'paused',
      },
      renamed
    ));

  it('terms of an attribute', async () => {
    const terms = admin.attributeTerms;
    const { id } = await ok(
      admin.productAttributes.create({ name, slug: `terms-${unique}` })
    );
    try {
      await roundTrip((o) => terms.batch(id, o), { name }, renamed);

      const term = await ok(terms.create(id, { name: 'Term' }));
      await ok(terms.update(id, term.id, { description: 'Updated' }));
      expect(ids(await ok(terms.list(id)))).toEqual([term.id]);
    } finally {
      await admin.productAttributes.delete(id, true);
    }
  });

  describe('of a product', () => {
    let productId = 0;
    afterAll(async () => {
      if (productId) await admin.products.delete(productId, true);
    });

    it('reviews', async () => {
      productId = (await ok(admin.products.create({ name }))).id;
      await roundTrip(
        (o) => admin.productReviews.batch(o),
        {
          product_id: productId,
          review: `Batch review ${unique}`,
          reviewer: 'Batch',
          reviewer_email: 'batch@example.com',
          rating: 5,
        },
        { rating: 4 }
      );
    });
  });

  it('settings, of one group and of several', async () => {
    const group = 'general';
    const id = 'woocommerce_store_city';
    const { value } = await ok(admin.settings.getSetting(group, id));
    const update = { id, value: value as string };

    const ofGroup = await ok(
      admin.settings.batchUpdateSettings(group, { update: [update] })
    );
    expect(ids(ofGroup.update)).toEqual([id]);

    const ofAny = await ok(
      admin.settings.batchUpdate({ update: [{ group, ...update }] })
    );
    expect(ids(ofAny.update)).toEqual([id]);
  });
});

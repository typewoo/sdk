import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAdmin, ok } from '../../helpers/live-clients.js';

const { admin } = createAdmin();
const createdIds: number[] = [];
let productId = 0;

beforeAll(async () => {
  const product = await ok(
    admin.products.create({
      name: 'Variation test',
      type: 'variable',
      attributes: [
        {
          name: 'Colour',
          options: ['Red', 'Blue'],
          variation: true,
          visible: true,
        },
      ],
    })
  );
  productId = product.id;
  createdIds.push(productId);
});

afterAll(async () => {
  for (const id of createdIds) await admin.products.delete(id, true);
});

describe('Admin products with every field — integration', () => {
  it('lists the products of the test store', async () => {
    const [simple] = await ok(admin.products.list({ sku: 'typewoo-fixture' }));
    expect(simple.downloads.length).toBe(1);

    const [variable] = await ok(
      admin.products.list({ sku: 'typewoo-fixture-variable' })
    );
    expect(variable.default_attributes.length).toBe(1);
    const variations = await ok(admin.products.listVariations(variable.id));
    expect(variations.length).toBe(2);
  });

  it('creates, reads, updates and deletes a variation', async () => {
    const created = await ok(
      admin.products.createVariation(productId, {
        regular_price: '10',
        attributes: [{ name: 'Colour', option: 'Red' }],
      })
    );
    expect(
      (await ok(admin.products.getVariation(productId, created.id))).id
    ).toBe(created.id);

    const updated = await ok(
      admin.products.updateVariation(productId, created.id, {
        regular_price: '12',
      })
    );
    expect(updated.regular_price).toBe('12');

    await ok(admin.products.deleteVariation(productId, created.id, true));
  });

  it('generates a variation for each option', async () => {
    const generated = await ok(admin.products.generateVariations(productId));
    expect(generated.count).toBe(2);

    // Red and Blue exist now; without Blue, its variation is left over.
    await ok(
      admin.products.update(productId, {
        attributes: [
          { name: 'Colour', options: ['Red'], variation: true, visible: true },
        ],
      })
    );
    const cleaned = await ok(
      admin.products.generateVariations(productId, { delete: true })
    );
    expect(cleaned.deleted_count).toBe(1);
  });

  it('duplicates a product', async () => {
    const [original] = await ok(
      admin.products.list({ sku: 'typewoo-fixture' })
    );
    const copy = await ok(admin.products.duplicate(original.id));
    createdIds.push(copy.id);
    expect(copy.id).not.toBe(original.id);
  });

  it('lists the names of custom fields', async () => {
    const names = await ok(admin.products.listCustomFieldNames());
    expect(names).toContain('typewoo_fixture');
  });
});

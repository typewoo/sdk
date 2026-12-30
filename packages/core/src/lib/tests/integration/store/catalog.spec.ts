import { describe, expect, it } from 'vitest';
import {
  createGuest,
  ok,
  storeHasVersion,
} from '../../helpers/live-clients.js';

const { store } = createGuest();

describe('Store catalog — integration', () => {
  it('reads a product with every field, and one with variations', async () => {
    const simple = await ok(store.products.single({ slug: 'fixture-product' }));
    expect(simple.attributes?.[0].taxonomy).toBeNull();

    const variable = await ok(
      store.products.single({ slug: 'fixture-variable-product' })
    );
    expect(variable.variations?.length).toBe(2);
    expect(variable.attributes?.[0].terms.map((t) => t.default)).toContain(
      true
    );
  });

  it('reads attributes and their terms', async () => {
    const attributes = await ok(store.attributes.list());
    const size = attributes.find((a) => a.taxonomy === 'pa_size');
    expect(size).toBeDefined();
    const id = Number(size?.id);

    expect((await ok(store.attributes.single(id))).taxonomy).toBe('pa_size');
    const terms = await ok(store.attributesTerms.list(id));
    expect(terms.map((t) => t.slug)).toContain('small');
  });

  it('reads the color of a term', async ({ skip }) => {
    skip(!(await storeHasVersion('11.1')), 'sent since 11.1');

    const attributes = await ok(store.attributes.list());
    const color = attributes.find((a) => a.taxonomy === 'pa_typewoo-color');
    const [red] = await ok(
      store.attributesTerms.list(Number(color?.id), {
        __experimental_visual: true,
        hide_empty: false,
      })
    );
    expect(red.__experimentalVisual).toEqual({
      type: 'color',
      value: '#ff0000',
    });
  });

  it('reads brands and a category', async () => {
    const brands = await ok(store.brands.list());
    const brand = brands.find((b) => b.slug === 'typewoo-fixture');
    expect(brand).toBeDefined();
    expect((await ok(store.brands.single(Number(brand?.id)))).slug).toBe(
      'typewoo-fixture'
    );

    const categories = await ok(store.categories.list());
    const category = categories.find((c) => c.slug === 'typewoo-fixture');
    expect(category?.image).toBeTruthy();
    expect((await ok(store.categories.single(Number(category?.id)))).slug).toBe(
      'typewoo-fixture'
    );
  });

  it('counts a collection', async () => {
    const counts = await ok(
      store.collectionData.calculate({
        calculate_price_range: true,
        calculate_rating_counts: true,
        calculate_stock_status_counts: true,
        calculate_attribute_counts: [{ taxonomy: 'pa_size', query_type: 'or' }],
        calculate_taxonomy_counts: ['product_cat'],
      })
    );
    expect(counts.price_range).toBeTruthy();
    expect(counts.attribute_counts?.length).toBeGreaterThan(0);
    expect(counts.taxonomy_counts?.length).toBeGreaterThan(0);
  });
});

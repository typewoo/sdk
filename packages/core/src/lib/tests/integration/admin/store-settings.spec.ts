import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAdmin, ok } from '../../helpers/live-clients.js';

const { admin } = createAdmin();

describe('Admin store settings — integration', () => {
  it('reads currencies and continents', async () => {
    expect((await ok(admin.data.getCurrency('EUR'))).code).toBe('EUR');
    const continents = await ok(admin.data.listContinents());
    expect(continents.map((c) => c.code)).toContain('EU');
    expect((await ok(admin.data.getContinent('EU'))).code).toBe('EU');
  });

  it('reads a category with an image', async () => {
    const [category] = await ok(
      admin.productCategories.list({ slug: 'typewoo-fixture' })
    );
    expect(category.image?.src).toContain('fixture-category');
  });

  it('saves a payment gateway', async () => {
    const { description } = await ok(admin.paymentGateways.get('cod'));
    const saved = await ok(
      admin.paymentGateways.update('cod', { description })
    );
    expect(saved.description).toBe(description);
  });

  it('saves a setting', async () => {
    const id = 'woocommerce_store_city';
    const { value } = await ok(admin.settings.getSetting('general', id));
    const saved = await ok(
      admin.settings.updateSetting('general', id, { value: value as string })
    );
    expect(saved.value).toBe(value);
  });

  it('creates, reads and deletes a tax class', async () => {
    const { slug } = await ok(admin.taxClasses.create({ name: 'Test class' }));
    const found = await ok(admin.taxClasses.get(slug));
    expect(found).toMatchObject([{ slug }]);
    await ok(admin.taxClasses.delete(slug));
  });

  it('reads the reports', async () => {
    const [sales] = await ok(admin.reports.getSalesReport({ period: 'year' }));
    expect(sales.total_orders).toBeGreaterThan(0);
    const sellers = await ok(
      admin.reports.getTopSellersReport({ period: 'year' })
    );
    expect(sellers.length).toBeGreaterThan(0);
    await ok(admin.reports.getCouponsTotals());
    await ok(admin.reports.getReviewsTotals());
  });

  describe('of a shipping zone', () => {
    let zoneId = 0;
    beforeAll(async () => {
      zoneId = (await ok(admin.shippingZones.create({ name: 'Test zone' }))).id;
    });
    afterAll(async () => {
      if (zoneId) await admin.shippingZones.delete(zoneId, true);
    });

    it('sets the locations', async () => {
      const locations = await ok(
        admin.shippingZones.updateLocations(zoneId, [
          { code: 'FR', type: 'country' },
        ])
      );
      expect(locations).toMatchObject([{ code: 'FR', type: 'country' }]);
      expect((await ok(admin.shippingZones.listLocations(zoneId))).length).toBe(
        1
      );
    });

    it('adds, reads, updates and deletes a method', async () => {
      const added = await ok(
        admin.shippingZones.addMethod(zoneId, 'flat_rate')
      );
      const id = added.instance_id;
      expect(
        (await ok(admin.shippingZones.getMethod(zoneId, id))).method_id
      ).toBe('flat_rate');

      const updated = await ok(
        admin.shippingZones.updateMethod(zoneId, id, { enabled: false })
      );
      expect(updated.enabled).toBe(false);
      await ok(admin.shippingZones.deleteMethod(zoneId, id, true));
    });
  });
});

import { describe, expect, it } from 'vitest';
import { createAdmin, ok } from '../../helpers/live-clients.js';
import { PAST_YEAR } from '../../helpers/analytics-period.js';

const { analytics } = createAdmin();

const range = { ...PAST_YEAR, interval: 'year' as const };

// Not by `customer_type`: WooCommerce reads a column that does not exist for it
// (`wc_order_stats.discount_amount`), so every segment is zero, and with
// `WP_DEBUG` on the database error is printed into the response.
const stats: Record<string, () => Parameters<typeof ok<Stats>>[0]> = {
  revenue: () => analytics.revenue.getStats({ ...range, segmentby: 'product' }),
  orders: () => analytics.orders.getStats({ ...range, segmentby: 'coupon' }),
  coupons: () => analytics.coupons.getStats({ ...range, segmentby: 'product' }),
  taxes: () => analytics.taxes.getStats({ ...range, segmentby: 'tax_rate_id' }),
  products: () =>
    analytics.products.getStats({ ...range, segmentby: 'product' }),
  variations: () =>
    analytics.variations.getStats({ ...range, segmentby: 'product' }),
};

type Stats = {
  totals: { segments?: unknown[] };
  intervals?: { subtotals: { segments?: unknown[] } }[];
};

describe('Analytics stats by segment — integration', () => {
  it.each(Object.keys(stats))('%s', async (report) => {
    const { totals, intervals } = await ok(stats[report]());
    expect(totals.segments?.length).toBeGreaterThan(0);
    expect(
      intervals?.some((i) => (i.subtotals.segments?.length ?? 0) > 0)
    ).toBe(true);
  });

  it('lists orders with their products, coupons and customer', async () => {
    const [order] = await ok(
      analytics.orders.list({ ...range, extended_info: true })
    );
    expect(order.extended_info?.products[0].name).toBeTruthy();
    expect(order.extended_info?.attribution.origin).toBeTruthy();
  });

  const details = {
    products: () => analytics.products.list({ ...range, extended_info: true }),
    categories: () =>
      analytics.categories.list({ ...range, extended_info: true }),
    variations: () =>
      analytics.variations.list({ ...range, extended_info: true }),
  };

  it.each(Object.entries(details))('lists %s by name', async (_, list) => {
    const [row] = await ok<{ extended_info?: { name?: string } }[]>(list());
    expect(row.extended_info?.name).toBeTruthy();
  });

  it('lists coupons by code', async () => {
    const [coupon] = await ok(
      analytics.coupons.list({ ...range, extended_info: true })
    );
    expect(coupon.extended_info?.code).toBeTruthy();
  });

  it('lists downloads', async () => {
    const downloads = await ok(analytics.downloads.list());
    expect(downloads.length).toBeGreaterThan(0);
  });
});

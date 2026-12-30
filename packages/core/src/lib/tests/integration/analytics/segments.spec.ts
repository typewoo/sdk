import { describe, expect, it } from 'vitest';
import { createAdmin, ok } from '../../helpers/live-clients.js';

const { analytics } = createAdmin();

const DAY = 24 * 60 * 60 * 1000;
const isoDate = (time: number) => new Date(time).toISOString().slice(0, 19);
const range = {
  after: isoDate(Date.now() - 365 * DAY),
  before: isoDate(Date.now() + DAY),
  interval: 'year' as const,
};

const stats: Record<string, () => Parameters<typeof ok<Stats>>[0]> = {
  revenue: () =>
    analytics.revenue.getStats({ ...range, segmentby: 'customer_type' }),
  orders: () =>
    analytics.orders.getStats({ ...range, segmentby: 'customer_type' }),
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
    const orders = await ok(
      analytics.orders.list({ ...range, extended_info: true })
    );
    expect(orders.length).toBeGreaterThan(0);
    expect(orders[0].extended_info).toBeDefined();
  });

  it('lists downloads', async () => {
    const downloads = await ok(analytics.downloads.list());
    expect(downloads.length).toBeGreaterThan(0);
  });
});

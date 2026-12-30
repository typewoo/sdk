import { z } from 'zod';
import {
  analyticsStatsIntervalSchema,
  analyticsStatsSegmentSchema,
} from '../stats.shared.js';

const productStatsFields = {
  items_sold: z.number().describe('Number of product items sold.'),
  net_revenue: z.number().describe('Net sales.'),
  orders_count: z.number().describe('Number of orders.'),
  // The API also sends these in totals, interval subtotals and segments,
  // although WC's schema omits them.
  products_count: z
    .number()
    .optional()
    .describe('Number of distinct products sold.'),
  variations_count: z
    .number()
    .optional()
    .describe('Number of distinct variations sold.'),
};

/**
 * A single product stats segment.
 */
export const AnalyticsProductSegmentSchema = analyticsStatsSegmentSchema(
  z.looseObject(productStatsFields),
  { labelRequired: true }
);
export type AnalyticsProductSegment = z.infer<
  typeof AnalyticsProductSegmentSchema
>;

/**
 * Product stats totals/subtotals shape
 */
export const AnalyticsProductStatsSchema = z.looseObject({
  ...productStatsFields,
  segments: z
    .array(AnalyticsProductSegmentSchema)
    .describe('Reports data grouped by segment condition.'),
});
export type AnalyticsProductStats = z.infer<typeof AnalyticsProductStatsSchema>;

export const AnalyticsProductIntervalSchema = analyticsStatsIntervalSchema(
  AnalyticsProductStatsSchema
);
export type AnalyticsProductInterval = z.infer<
  typeof AnalyticsProductIntervalSchema
>;

export const AnalyticsProductsStatsResponseSchema = z.looseObject({
  totals: AnalyticsProductStatsSchema.describe('Totals data.'),
  intervals: z
    .array(AnalyticsProductIntervalSchema)
    .optional()
    .describe('Reports data grouped by intervals.'),
});
export type AnalyticsProductsStatsResponse = z.infer<
  typeof AnalyticsProductsStatsResponseSchema
>;

/**
 * Extended info for a product detail row, sent with `extended_info: true`.
 * A deleted product only has a `name`.
 */
export const AnalyticsProductExtendedInfoSchema = z.looseObject({
  name: z.string().optional().describe('Product name.'),
  price: z.number().optional().describe('Product price.'),
  image: z.string().optional().describe('Product image, as an HTML tag.'),
  permalink: z.string().optional().describe('Product link.'),
  stock_status: z.string().optional().describe('Product inventory status.'),
  stock_quantity: z
    .number()
    .optional()
    .describe('Product inventory quantity. 0 when stock is not managed.'),
  manage_stock: z.boolean().optional().describe('Whether stock is managed.'),
  low_stock_amount: z
    .number()
    .optional()
    .describe('Product inventory threshold for low stock.'),
  category_ids: z
    .array(z.number())
    .optional()
    .describe('Product category IDs.'),
  variations: z
    .array(z.number())
    .optional()
    .describe('Product variations IDs. Only for a variable product.'),
  sku: z.string().optional().describe('Product SKU.'),
});
export type AnalyticsProductExtendedInfo = z.infer<
  typeof AnalyticsProductExtendedInfoSchema
>;

/**
 * Single product row from the products detail endpoint
 */
export const AnalyticsProductSchema = z.looseObject({
  product_id: z.number().describe('Product ID.'),
  items_sold: z.number().describe('Number of items sold.'),
  net_revenue: z.number().describe('Total Net sales of all items sold.'),
  orders_count: z.number().describe('Number of orders product appeared in.'),
  extended_info: AnalyticsProductExtendedInfoSchema.optional().describe(
    'Empty unless requested with `extended_info`.'
  ),
});
export type AnalyticsProduct = z.infer<typeof AnalyticsProductSchema>;

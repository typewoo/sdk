import { z } from 'zod';
import {
  analyticsStatsIntervalSchema,
  analyticsStatsSegmentSchema,
} from '../stats.shared.js';

const variationStatsFields = {
  items_sold: z.number().describe('Number of variation items sold.'),
  net_revenue: z.number().describe('Net sales.'),
  orders_count: z.number().describe('Number of orders.'),
  // The API also sends this in totals, interval subtotals and segments,
  // although WC's schema omits it.
  variations_count: z
    .number()
    .optional()
    .describe('Number of distinct variations sold.'),
};

/**
 * A single variation stats segment.
 */
export const AnalyticsVariationSegmentSchema = analyticsStatsSegmentSchema(
  z.looseObject(variationStatsFields),
  { labelRequired: true }
);
export type AnalyticsVariationSegment = z.infer<
  typeof AnalyticsVariationSegmentSchema
>;

/**
 * Variation stats totals/subtotals shape
 */
export const AnalyticsVariationStatsSchema = z.looseObject({
  ...variationStatsFields,
  segments: z
    .array(AnalyticsVariationSegmentSchema)
    .describe('Reports data grouped by segment condition.'),
});
export type AnalyticsVariationStats = z.infer<
  typeof AnalyticsVariationStatsSchema
>;

export const AnalyticsVariationIntervalSchema = analyticsStatsIntervalSchema(
  AnalyticsVariationStatsSchema
);
export type AnalyticsVariationInterval = z.infer<
  typeof AnalyticsVariationIntervalSchema
>;

export const AnalyticsVariationsStatsResponseSchema = z.looseObject({
  totals: AnalyticsVariationStatsSchema.describe('Totals data.'),
  intervals: z
    .array(AnalyticsVariationIntervalSchema)
    .optional()
    .describe('Reports data grouped by intervals.'),
});
export type AnalyticsVariationsStatsResponse = z.infer<
  typeof AnalyticsVariationsStatsResponseSchema
>;

/**
 * Extended info for a variation detail row, sent with `extended_info: true`.
 */
export const AnalyticsVariationExtendedInfoSchema = z.looseObject({
  deleted: z
    .boolean()
    .optional()
    .describe('True when the variation and its product were deleted.'),
  name: z.string().optional().describe('Product name.'),
  price: z.number().optional().describe('Product price.'),
  image: z.string().optional().describe('Product image, as an HTML tag.'),
  permalink: z.string().optional().describe('Product link.'),
  stock_status: z.string().optional().describe('Product inventory status.'),
  stock_quantity: z
    .number()
    .nullable()
    .optional()
    .describe('Product inventory quantity, or null when not managed.'),
  low_stock_amount: z
    .number()
    .optional()
    .describe('Product inventory threshold for low stock.'),
  sku: z.string().optional().describe('Product SKU.'),
  attributes: z
    .array(
      z.looseObject({
        id: z.number().describe('Attribute ID. 0 for a custom attribute.'),
        name: z.string().describe('Attribute name.'),
        option: z.string().describe('Selected attribute term name.'),
      })
    )
    .optional()
    .describe('Product attributes.'),
});
export type AnalyticsVariationExtendedInfo = z.infer<
  typeof AnalyticsVariationExtendedInfoSchema
>;

/**
 * Single variation row from the variations detail endpoint
 */
export const AnalyticsVariationSchema = z.looseObject({
  product_id: z.number().describe('Product ID.'),
  variation_id: z.number().describe('Product ID.'),
  items_sold: z.number().describe('Number of items sold.'),
  net_revenue: z.number().describe('Total Net sales of all items sold.'),
  orders_count: z.number().describe('Number of orders product appeared in.'),
  extended_info: AnalyticsVariationExtendedInfoSchema.optional().describe(
    'Empty unless requested with `extended_info`.'
  ),
});
export type AnalyticsVariation = z.infer<typeof AnalyticsVariationSchema>;

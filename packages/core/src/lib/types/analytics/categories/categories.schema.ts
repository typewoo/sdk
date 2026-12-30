import { z } from 'zod';

/**
 * Extended info for a category detail row, sent with `extended_info: true`.
 */
export const AnalyticsCategoryExtendedInfoSchema = z.looseObject({
  name: z.string().optional().describe('Category name.'),
});
export type AnalyticsCategoryExtendedInfo = z.infer<
  typeof AnalyticsCategoryExtendedInfoSchema
>;

/**
 * Single category row from the categories detail endpoint
 */
export const AnalyticsCategorySchema = z.looseObject({
  category_id: z.number().describe('Category ID.'),
  items_sold: z.number().describe('Amount of items sold.'),
  net_revenue: z.number().describe('Total sales.'),
  orders_count: z.number().describe('Number of orders.'),
  products_count: z.number().describe('Amount of products.'),
  extended_info: AnalyticsCategoryExtendedInfoSchema.optional().describe(
    'Empty unless requested with `extended_info`.'
  ),
});
export type AnalyticsCategory = z.infer<typeof AnalyticsCategorySchema>;

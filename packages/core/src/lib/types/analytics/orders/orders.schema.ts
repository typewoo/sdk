import { z } from 'zod';
import {
  analyticsStatsIntervalSchema,
  analyticsStatsSegmentSchema,
} from '../stats.shared.js';

const orderStatsFields = {
  orders_count: z.number().describe('Number of orders'),
  num_items_sold: z.number().describe('Number of items sold'),
  coupons: z.number().describe('Amount discounted by coupons.'),
  coupons_count: z.number().describe('Unique coupons count.'),
  net_revenue: z.number().describe('Net sales.'),
  avg_items_per_order: z.number().describe('Average items per order'),
  avg_order_value: z.number().describe('Average order value.'),
  total_customers: z.number().describe('Total distinct customers.'),
  products: z.number().optional().describe('Number of distinct products sold.'),
  gross_sales: z.number().optional().describe('Gross sales.'),
  total_sales: z.number().optional().describe('Total sales.'),
  refunds: z.number().optional().describe('Total of refunds.'),
  taxes: z.number().optional().describe('Total of taxes.'),
  shipping: z.number().optional().describe('Total of shipping.'),
};

/**
 * A single order stats segment. The API omits `products` and `gross_sales`
 * from segment subtotals, although WC's schema declares `products`.
 */
export const AnalyticsOrderSegmentSchema = analyticsStatsSegmentSchema(
  z.looseObject(orderStatsFields).omit({ products: true, gross_sales: true })
);
export type AnalyticsOrderSegment = z.infer<typeof AnalyticsOrderSegmentSchema>;

/**
 * Order stats totals/subtotals shape
 */
export const AnalyticsOrderStatsSchema = z.looseObject({
  ...orderStatsFields,
  segments: z
    .array(AnalyticsOrderSegmentSchema)
    .describe('Reports data grouped by segment condition.'),
});
export type AnalyticsOrderStats = z.infer<typeof AnalyticsOrderStatsSchema>;

/** Interval subtotals: same as the totals, minus `products`. */
export const AnalyticsOrderIntervalSchema = analyticsStatsIntervalSchema(
  AnalyticsOrderStatsSchema.omit({ products: true })
);
export type AnalyticsOrderInterval = z.infer<
  typeof AnalyticsOrderIntervalSchema
>;

export const AnalyticsOrdersStatsResponseSchema = z.looseObject({
  totals: AnalyticsOrderStatsSchema.describe('Totals data.'),
  intervals: z
    .array(AnalyticsOrderIntervalSchema)
    .optional()
    .describe('Reports data grouped by intervals.'),
});
export type AnalyticsOrdersStatsResponse = z.infer<
  typeof AnalyticsOrdersStatsResponseSchema
>;

/**
 * Extended info for an order detail row
 */
export const AnalyticsOrderExtendedInfoSchema = z.object({
  products: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        quantity: z.number(),
      })
    )
    .optional(),
  coupons: z
    .array(
      z.object({
        id: z.number(),
        code: z.string(),
      })
    )
    .optional(),
  customer: z
    .object({
      customer_id: z.number().optional(),
      name: z.string().optional(),
      email: z.string().optional(),
    })
    .optional(),
  attribution: z.looseObject({}).optional(),
});
export type AnalyticsOrderExtendedInfo = z.infer<
  typeof AnalyticsOrderExtendedInfoSchema
>;

/**
 * Single order row from the orders detail endpoint
 */
export const AnalyticsOrderSchema = z.looseObject({
  order_id: z.number().describe('Order ID.'),
  // `parent_id`, `date` and `total_sales` are sent by the reports API, though
  // WC's schema does not mention them.
  parent_id: z
    .number()
    .optional()
    .describe('For a refund, ID of the refunded order. Otherwise 0.'),
  order_number: z
    .union([z.string(), z.number()])
    .optional()
    .describe('Order Number.'),
  date: z
    .string()
    .optional()
    .describe(
      "The date reports count the order on (created, paid or completed, as set in the Analytics settings), in the site's timezone."
    ),
  date_created: z
    .string()
    .describe("Date the order was created, in the site's timezone."),
  date_created_gmt: z
    .string()
    .optional()
    .describe('Date the order was created, as GMT.'),
  status: z.string().describe('Order status.'),
  customer_id: z.number().describe('Customer ID.'),
  net_total: z.number().describe('Net total revenue.'),
  total_sales: z
    .number()
    .optional()
    .describe('Order total, including taxes and shipping.'),
  num_items_sold: z.number().describe('Number of items sold.'),
  customer_type: z.string().optional().describe('Returning or new customer.'),
  payment_method: z.string().optional().meta({
    description: 'Payment gateway ID the order was paid with.',
    since: '11.3',
  }),
  total_formatted: z
    .string()
    .optional()
    .describe('Net total revenue (formatted).'),
  extended_info: z.record(z.string(), z.unknown()).optional(),
});
export type AnalyticsOrder = z.infer<typeof AnalyticsOrderSchema>;

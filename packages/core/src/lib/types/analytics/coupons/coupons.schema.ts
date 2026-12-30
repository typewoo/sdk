import { z } from 'zod';
import {
  analyticsStatsIntervalSchema,
  analyticsStatsSegmentSchema,
} from '../stats.shared.js';

const couponStatsFields = {
  amount: z.number().describe('Net discount amount.'),
  coupons_count: z.number().describe('Number of coupons.'),
  orders_count: z.number().describe('Number of discounted orders.'),
};

/**
 * A single coupon stats segment
 */
export const AnalyticsCouponSegmentSchema = analyticsStatsSegmentSchema(
  z.looseObject(couponStatsFields)
);
export type AnalyticsCouponSegment = z.infer<
  typeof AnalyticsCouponSegmentSchema
>;

/**
 * Coupon stats totals/subtotals shape
 */
export const AnalyticsCouponStatsSchema = z.looseObject({
  ...couponStatsFields,
  segments: z
    .array(AnalyticsCouponSegmentSchema)
    .describe('Reports data grouped by segment condition.'),
});
export type AnalyticsCouponStats = z.infer<typeof AnalyticsCouponStatsSchema>;

export const AnalyticsCouponIntervalSchema = analyticsStatsIntervalSchema(
  AnalyticsCouponStatsSchema
);
export type AnalyticsCouponInterval = z.infer<
  typeof AnalyticsCouponIntervalSchema
>;

export const AnalyticsCouponsStatsResponseSchema = z.looseObject({
  totals: AnalyticsCouponStatsSchema.describe('Totals data.'),
  intervals: z
    .array(AnalyticsCouponIntervalSchema)
    .optional()
    .describe('Reports data grouped by intervals.'),
});
export type AnalyticsCouponsStatsResponse = z.infer<
  typeof AnalyticsCouponsStatsResponseSchema
>;

/**
 * Extended info for a coupon detail row, sent with `extended_info: true`.
 */
export const AnalyticsCouponExtendedInfoSchema = z.looseObject({
  code: z.string().optional().describe('Coupon code.'),
  date_created: z.string().optional().describe('Coupon creation date.'),
  date_created_gmt: z
    .string()
    .optional()
    .describe('Coupon creation date in GMT.'),
  date_expires: z
    .string()
    .optional()
    .describe('Coupon expiration date, or empty.'),
  date_expires_gmt: z
    .string()
    .optional()
    .describe('Coupon expiration date in GMT, or empty.'),
  discount_type: z.string().optional().describe('Coupon discount type.'),
});
export type AnalyticsCouponExtendedInfo = z.infer<
  typeof AnalyticsCouponExtendedInfoSchema
>;

/**
 * Single coupon row from the coupons detail endpoint
 */
export const AnalyticsCouponSchema = z.looseObject({
  coupon_id: z.number().describe('Coupon ID.'),
  amount: z.number().describe('Net discount amount.'),
  orders_count: z.number().describe('Number of orders.'),
  extended_info: AnalyticsCouponExtendedInfoSchema.optional().describe(
    'Empty unless requested with `extended_info`.'
  ),
});
export type AnalyticsCoupon = z.infer<typeof AnalyticsCouponSchema>;

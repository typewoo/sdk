import { z } from 'zod';

const AnalyticsIntervalEnum = z.enum([
  'hour',
  'day',
  'week',
  'month',
  'quarter',
  'year',
]);

const AnalyticsStatsQueryParamsSchema = z.object({
  before: z
    .string()
    .optional()
    .describe(
      'Limit response to resources published before a given ISO8601 compliant date.'
    ),
  after: z
    .string()
    .optional()
    .describe(
      'Limit response to resources published after a given ISO8601 compliant date.'
    ),
  interval: AnalyticsIntervalEnum.default('week')
    .optional()
    .describe('Time interval to use for buckets in the returned data.'),
  page: z
    .number()
    .default(1)
    .optional()
    .describe('Current page of the collection.'),
  per_page: z
    .number()
    .default(10)
    .optional()
    .describe('Maximum number of items to be returned in result set.'),
  orderby: z
    .string()
    .default('date')
    .optional()
    .describe('Sort collection by object attribute.'),
  order: z
    .enum(['asc', 'desc'])
    .default('desc')
    .optional()
    .describe('Order sort attribute ascending or descending.'),
  force_cache_refresh: z
    .boolean()
    .optional()
    .describe('Force retrieval of fresh data instead of from the cache.'),
  fields: z
    .array(z.string())
    .optional()
    .describe('Limit stats fields to the specified items.'),
});

const AnalyticsListQueryParamsSchema = z.object({
  before: z
    .string()
    .optional()
    .describe(
      'Limit response to resources published before a given ISO8601 compliant date.'
    ),
  after: z
    .string()
    .optional()
    .describe(
      'Limit response to resources published after a given ISO8601 compliant date.'
    ),
  page: z
    .number()
    .default(1)
    .optional()
    .describe('Current page of the collection.'),
  per_page: z
    .number()
    .default(10)
    .optional()
    .describe('Maximum number of items to be returned in result set.'),
  orderby: z
    .string()
    .default('tax_rate_id')
    .optional()
    .describe('Sort collection by object attribute.'),
  order: z
    .enum(['asc', 'desc'])
    .default('desc')
    .optional()
    .describe('Order sort attribute ascending or descending.'),
  extended_info: z
    .boolean()
    .optional()
    .describe('Add additional piece of info about each tax to the report.'),
  force_cache_refresh: z
    .boolean()
    .optional()
    .describe('Force retrieval of fresh data instead of from the cache.'),
});

/**
 * Query parameters for taxes stats endpoint
 */
export const AnalyticsTaxesStatsQueryParamsSchema =
  AnalyticsStatsQueryParamsSchema.extend({
    context: z
      .enum(['edit', 'view'])
      .default('view')
      .optional()
      .describe(
        'Scope under which the request is made; determines fields present in response.'
      ),
    taxes: z
      .array(z.number())
      .optional()
      .describe(
        'Limit result set to all items that have the specified term assigned in the taxes taxonomy.'
      ),
    location_includes: z.string().optional().meta({
      description:
        'Includes tax rates by location (state, country). Provide a comma-separated list of locations. Each location can be a country code (e.g. GB) or combination of country and state (e.g. US:CA).',
      since: '11.3',
    }),
    location_excludes: z.string().optional().meta({
      description:
        'Excludes tax rates by location (state, country). Provide a comma-separated list of locations. Each location can be a country code (e.g. GB) or combination of country and state (e.g. US:CA).',
      since: '11.3',
    }),
    orderby: z
      .enum([
        'date',
        'items_sold',
        'orders_count',
        'products_count',
        'total_sales',
      ])
      .default('date')
      .optional()
      .describe('Sort collection by object attribute.'),
    segmentby: z
      .enum(['tax_rate_id'])
      .optional()
      .describe('Segment the response by additional constraint.'),
  });
export type AnalyticsTaxesStatsQueryParams = z.input<
  typeof AnalyticsTaxesStatsQueryParamsSchema
>;

/**
 * Query parameters for taxes list (detail) endpoint
 */
export const AnalyticsTaxesListQueryParamsSchema =
  AnalyticsListQueryParamsSchema.omit({ extended_info: true }).extend({
    context: z
      .enum(['edit', 'view'])
      .default('view')
      .optional()
      .describe(
        'Scope under which the request is made; determines fields present in response.'
      ),
    // WC declares tax rate IDs as strings here; numbers are accepted too
    // since they serialise the same in the query string.
    taxes: z
      .array(z.union([z.string(), z.number()]))
      .optional()
      .describe('Limit result set to items assigned one or more tax rates.'),
    location_includes: z.string().optional().meta({
      description:
        'Includes tax rates by location (state, country). Provide a comma-separated list of locations. Each location can be a country code (e.g. GB) or combination of country and state (e.g. US:CA).',
      since: '11.3',
    }),
    location_excludes: z.string().optional().meta({
      description:
        'Excludes tax rates by location (state, country). Provide a comma-separated list of locations. Each location can be a country code (e.g. GB) or combination of country and state (e.g. US:CA).',
      since: '11.3',
    }),
    orderby: z
      .enum([
        'name',
        'order_tax',
        'order_taxable_amount',
        'orders_count',
        'rate',
        'shipping_tax',
        'shipping_taxable_amount',
        'tax_code',
        'tax_rate_id',
        'taxable_amount',
        'total_tax',
      ])
      .default('tax_rate_id')
      .optional()
      .describe(
        'Sort collection by object attribute. `taxable_amount` needs WooCommerce 11.2+, `order_taxable_amount` and `shipping_taxable_amount` need 11.3+.'
      ),
  });
export type AnalyticsTaxesListQueryParams = z.input<
  typeof AnalyticsTaxesListQueryParamsSchema
>;

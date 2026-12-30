import { schemaRegistry } from '../../schema-registry.js';
import {
  ANALYTICS_STATS_INTERVAL_ID_BUG,
  ANALYTICS_STATS_SEGMENT_LABEL_FIELDS,
  analyticsStatsFieldPaths,
  notInSegments,
} from '../stats.shared.js';
import {
  AnalyticsOrderSchema,
  AnalyticsOrdersStatsResponseSchema,
} from './orders.schema.js';
import {
  AnalyticsOrdersListQueryParamsSchema,
  AnalyticsOrdersStatsQueryParamsSchema,
} from './orders.query.schema.js';

schemaRegistry.add(AnalyticsOrderSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/orders',
  kind: 'response',
  // WC does not say what is in `extended_info`.
  undocumented: ['parent_id', 'date', 'total_sales', 'extended_info'],
});
schemaRegistry.add(AnalyticsOrdersListQueryParamsSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/orders',
  kind: 'query',
  method: 'GET',
});
schemaRegistry.add(AnalyticsOrdersStatsResponseSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/orders/stats',
  kind: 'response',
  undocumented: [
    ...ANALYTICS_STATS_SEGMENT_LABEL_FIELDS,
    ...analyticsStatsFieldPaths([
      'gross_sales',
      'total_sales',
      'refunds',
      'taxes',
      'shipping',
    ]),
  ],
  knownSchemaBugs: [
    ANALYTICS_STATS_INTERVAL_ID_BUG,
    ...notInSegments('products'),
  ],
});
schemaRegistry.add(AnalyticsOrdersStatsQueryParamsSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/orders/stats',
  kind: 'query',
  method: 'GET',
});

export * from './orders.schema.js';
export * from './orders.query.schema.js';

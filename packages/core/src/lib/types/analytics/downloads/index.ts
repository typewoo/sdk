import { schemaRegistry } from '../../schema-registry.js';
import { ANALYTICS_STATS_INTERVAL_ID_BUG } from '../stats.shared.js';
import {
  AnalyticsDownloadSchema,
  AnalyticsDownloadsStatsResponseSchema,
} from './downloads.schema.js';
import {
  AnalyticsDownloadsListQueryParamsSchema,
  AnalyticsDownloadsStatsQueryParamsSchema,
} from './downloads.query.schema.js';

schemaRegistry.add(AnalyticsDownloadSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/downloads',
  kind: 'response',
  // The order may have been deleted since.
  knownNullable: ['order_number'],
});
schemaRegistry.add(AnalyticsDownloadsListQueryParamsSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/downloads',
  kind: 'query',
  method: 'GET',
});
schemaRegistry.add(AnalyticsDownloadsStatsResponseSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/downloads/stats',
  kind: 'response',
  knownSchemaBugs: [ANALYTICS_STATS_INTERVAL_ID_BUG],
});
schemaRegistry.add(AnalyticsDownloadsStatsQueryParamsSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/downloads/stats',
  kind: 'query',
  method: 'GET',
});

export * from './downloads.schema.js';
export * from './downloads.query.schema.js';

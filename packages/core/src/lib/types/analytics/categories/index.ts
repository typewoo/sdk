import { schemaRegistry } from '../../schema-registry.js';
import { AnalyticsCategorySchema } from './categories.schema.js';
import { AnalyticsCategoriesListQueryParamsSchema } from './categories.query.schema.js';

schemaRegistry.add(AnalyticsCategorySchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/categories',
  kind: 'response',
  undocumented: ['extended_info'], // WC does not say what is in it.
});
schemaRegistry.add(AnalyticsCategoriesListQueryParamsSchema, {
  surface: 'analytics',
  route: '/wc-analytics/reports/categories',
  kind: 'query',
  method: 'GET',
});

export * from './categories.schema.js';
export * from './categories.query.schema.js';

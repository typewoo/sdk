import { schemaRegistry } from '../../schema-registry.js';
import { ProductBrandRequestSchema } from './product.brand.query.schema.js';
import { ProductBrandResponseSchema } from './product.brand.schema.js';

schemaRegistry.add(ProductBrandResponseSchema, {
  surface: 'store',
  route: '/wc/store/v1/products/brands',
  kind: 'response',
  alsoAt: ['/wc/store/v1/products/brands/(?P<identifier>[\\w-]+)'],
  knownNullable: ['image'],
});

schemaRegistry.add(ProductBrandRequestSchema, {
  surface: 'store',
  route: '/wc/store/v1/products/brands',
  kind: 'query',
  method: 'GET',
});

export * from './product.brand.query.schema.js';
export * from './product.brand.schema.js';

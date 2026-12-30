import { schemaRegistry } from '../../schema-registry.js';
import { ProductRequestSchema } from './product.query.schema.js';
import { ProductResponseSchema } from './product.schema.js';

schemaRegistry.add(ProductResponseSchema, {
  surface: 'store',
  route: '/wc/store/v1/products',
  kind: 'response',
  alsoAt: [
    '/wc/store/v1/products/(?P<id>[\\d]+)',
    '/wc/store/v1/products/(?P<slug>[\\S]+)',
  ],
  // Null for an attribute that exists on this product only.
  knownNullable: ['attributes[].taxonomy'],
});
schemaRegistry.add(ProductRequestSchema, {
  surface: 'store',
  route: '/wc/store/v1/products',
  kind: 'query',
  method: 'GET',
});

export * from './product.embedded.schema.js';
export * from './product.price.schema.js';
export * from './product.query.schema.js';
export * from './product.schema.js';

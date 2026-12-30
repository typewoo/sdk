import { schemaRegistry } from '../../schema-registry.js';
import { CartExtensionsRequestSchema } from './cart.extensions.create.schema.js';
import { CartExtensionsResponseSchema } from './cart.extensions.schema.js';

schemaRegistry.add(CartExtensionsRequestSchema, {
  surface: 'store',
  route: '/wc/store/v1/cart/extensions',
  kind: 'request',
  method: 'POST',
});
schemaRegistry.add(CartExtensionsResponseSchema, {
  surface: 'store',
  route: '/wc/store/v1/cart/extensions',
  kind: 'response',
  // The cart itself is compared at /wc/store/v1/cart.
  noUpstreamSchema:
    'WC publishes an empty schema for this route, but responds with the cart.',
});

export * from './cart.extensions.create.schema.js';
export * from './cart.extensions.schema.js';

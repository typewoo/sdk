import { schemaRegistry } from '../../schema-registry.js';
import { CartExtensionsRequestSchema } from './cart.extensions.create.schema.js';

schemaRegistry.add(CartExtensionsRequestSchema, {
  surface: 'store',
  route: '/wc/store/v1/cart/extensions',
  kind: 'request',
  method: 'POST',
});
// Only the request is registered: WC publishes an empty response schema for
// this route, but responds with the cart (see CartExtensionsResponseSchema), so
// every cart field would be reported as drift. The cart itself is checked at
// /wc/store/v1/cart, and this response by the integration tests.

export * from './cart.extensions.create.schema.js';
export * from './cart.extensions.schema.js';

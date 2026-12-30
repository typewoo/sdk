import {
  EXTENSIONS_DEFAULT_SCHEMA_BUG,
  PARTIAL_ADDRESS_SCHEMA_BUGS,
} from '../known-schema-bugs.js';
import { schemaRegistry } from '../../schema-registry.js';
import { OrderResponseSchema } from './order.schema.js';
import {
  OrderQueryParamsSchema,
  OrderRequestSchema,
} from './order.query.schema.js';

schemaRegistry.add(OrderResponseSchema, {
  surface: 'store',
  route: '/wc/store/v1/order/(?P<id>[\\d]+)',
  kind: 'response',
  undocumented: ['fees'],
  knownSchemaBugs: [
    {
      field: 'items[].item_data[]',
      reason:
        'Sent by all versions. Before 11.2, WC published the fields of cart item data instead (`name`, `display`).',
      driftKinds: ['version-undeclared'],
    },
    {
      field: 'items[].type',
      reason: 'WC reuses the cart item schema, but order items have no type.',
      driftKinds: ['missing-in-sdk'],
    },
    {
      field: 'items[].extensions',
      reason:
        'WC reuses the cart item schema, but sends no extension data for order items.',
      driftKinds: ['missing-in-sdk'],
    },
  ],
});
schemaRegistry.add(OrderQueryParamsSchema, {
  surface: 'store',
  route: '/wc/store/v1/order/(?P<id>[\\d]+)',
  kind: 'query',
  method: 'GET',
  // The order key and billing email are read from the query by the route's
  // permission check, not declared in its schema.
  undocumented: ['key', 'billing_email'],
});
schemaRegistry.add(OrderRequestSchema, {
  surface: 'store',
  route: '/wc/store/v1/checkout/(?P<id>[\\d]+)',
  kind: 'request',
  method: 'POST',
  openEnums: ['payment_method'],
  knownSchemaBugs: [
    ...PARTIAL_ADDRESS_SCHEMA_BUGS,
    EXTENSIONS_DEFAULT_SCHEMA_BUG,
  ],
  // The order key and billing email are read from the request by the
  // route's permission check, not declared in its schema.
  undocumented: ['key', 'billing_email'],
});

export * from './order.billing.schema.js';
export * from './order.coupon.schema.js';
export * from './order.fee.schema.js';
export * from './order.item.schema.js';
export * from './order.query.schema.js';
export * from './order.schema.js';
export * from './order.shipping.schema.js';
export * from './order.total.schema.js';

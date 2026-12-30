import { schemaRegistry } from '../../schema-registry.js';
import { requestOnlyFields } from '../../known-schema-bugs.js';
import { CheckoutCreateRequestSchema } from './checkout.create.schema.js';
import { CheckoutResponseSchema } from './checkout.schema.js';
import { CheckoutUpdateRequestSchema } from './checkout.update.schema.js';
import {
  EXTENSIONS_DEFAULT_SCHEMA_BUG,
  PARTIAL_ADDRESS_SCHEMA_BUGS,
} from '../known-schema-bugs.js';

schemaRegistry.add(CheckoutResponseSchema, {
  surface: 'store',
  route: '/wc/store/v1/checkout',
  kind: 'response',
  alsoAt: ['/wc/store/v1/checkout/(?P<id>[\\d]+)'],
  openEnums: ['payment_method'],
  knownSchemaBugs: [
    ...requestOnlyFields('extensions.woocommerce/order-attribution'),
    {
      field: 'create_account',
      reason:
        'A request parameter that WC publishes for /checkout only, and never returns.',
      driftKinds: ['missing-in-sdk'],
    },
  ],
});
schemaRegistry.add(CheckoutCreateRequestSchema, {
  surface: 'store',
  route: '/wc/store/v1/checkout',
  kind: 'request',
  method: 'POST',
  openEnums: ['payment_method'],
  knownSchemaBugs: [
    ...PARTIAL_ADDRESS_SCHEMA_BUGS,
    EXTENSIONS_DEFAULT_SCHEMA_BUG,
  ],
});
schemaRegistry.add(CheckoutUpdateRequestSchema, {
  surface: 'store',
  route: '/wc/store/v1/checkout',
  kind: 'request',
  method: 'PUT',
  openEnums: ['payment_method'],
  knownSchemaBugs: PARTIAL_ADDRESS_SCHEMA_BUGS,
});

export * from './checkout.billing.schema.js';
export * from './checkout.create.schema.js';
export * from './checkout.schema.js';
export * from './checkout.shipping.schema.js';
export * from './checkout.update.schema.js';

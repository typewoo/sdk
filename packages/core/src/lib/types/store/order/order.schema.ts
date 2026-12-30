import { z } from 'zod';
import { CartErrorResponseSchema } from '../cart/cart.error.schema.js';
import { OrderBillingResponseSchema } from './order.billing.schema.js';
import { OrderCouponResponseSchema } from './order.coupon.schema.js';
import { OrderFeeResponseSchema } from './order.fee.schema.js';
import { OrderItemResponseSchema } from './order.item.schema.js';
import { OrderShippingResponseSchema } from './order.shipping.schema.js';
import { OrderTotalResponseSchema } from './order.total.schema.js';

export const OrderResponseSchema = z.looseObject({
  id: z.number().describe('The order ID.'),
  status: z.string().describe('Status of the order.'),
  coupons: z
    .array(OrderCouponResponseSchema)
    .describe('List of applied cart coupons.'),
  fees: z
    .array(OrderFeeResponseSchema)
    .optional()
    .describe('List of the fees of the order.'),
  shipping_address: OrderShippingResponseSchema.describe(
    'Current set shipping address for the customer.'
  ),
  billing_address: OrderBillingResponseSchema.describe(
    'Current set billing address for the customer.'
  ),
  items: z
    .array(OrderItemResponseSchema)
    .optional()
    .describe('Line items data.'),
  needs_payment: z
    .boolean()
    .describe(
      'True if the cart needs payment. False for carts with only free products and no shipping costs.'
    ),
  needs_shipping: z
    .boolean()
    .describe(
      'True if the cart needs shipping. False for carts with only digital goods or stores with no shipping methods set-up.'
    ),
  totals: OrderTotalResponseSchema.describe('Order totals.'),
  errors: z
    .array(CartErrorResponseSchema)
    .describe(
      'List of cart item errors, for example, items in the cart which are out of stock.'
    ),
  payment_requirements: z
    .array(z.string())
    .describe(
      'List of required payment gateway features to process the order.'
    ),
});

export type OrderResponse = z.infer<typeof OrderResponseSchema>;

import { z } from 'zod';
import { CheckoutBillingResponseSchema } from './checkout.billing.schema.js';
import { CheckoutShippingResponseSchema } from './checkout.shipping.schema.js';

export const CheckoutResponseSchema = z.looseObject({
  order_id: z.number().describe('The order ID to process during checkout.'),
  status: z
    .string()
    .describe(
      'Order status. Payment providers will update this value after payment.'
    ),
  order_key: z
    .string()
    .describe(
      'Order key used to check validity or protect access to certain order data.'
    ),
  customer_note: z
    .string()
    .optional()
    .describe('Note added to the order by the customer during checkout.'),
  customer_id: z
    .number()
    .describe('Customer ID if registered. Will return 0 for guests.'),
  billing_address:
    // Responses always include every address key (empty strings when unset).
    CheckoutBillingResponseSchema.required().describe('Billing address.'),
  shipping_address: CheckoutShippingResponseSchema.required()
    .optional()
    .describe('Shipping address.'),
  /**
   * The ID of the payment method. Any gateway enabled on the store is valid,
   * so this is not an enum (WC's schema only lists the gateways enabled on
   * the site it was generated from).
   */
  payment_method: z
    .string()
    .optional()
    .describe(
      'The ID of the payment method being used to process the payment.'
    ),
  payment_result: z
    .looseObject({
      payment_status: z
        .string()
        .optional()
        .describe(
          'Status of the payment returned by the gateway. One of success, pending, failure, error.'
        ),
      payment_details: z
        .array(
          z.looseObject({
            key: z.string().optional(),
            value: z.string().optional(),
          })
        )
        .optional()
        .describe('An array of data being returned from the payment gateway.'),
      redirect_url: z
        .string()
        .optional()
        .describe(
          'A URL to redirect the customer after checkout. This could be, for example, a link to the payment processors website.'
        ),
    })
    .nullable()
    .optional()
    .describe('Result of payment processing, or null if not yet processed.'),
  additional_fields: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('Additional fields to be persisted on the order.'),
  order_number: z
    .string()
    .optional()
    .describe('Order number used for display.'),
  extensions: z
    .looseObject({})
    .optional()
    .describe('Data added by plugins, by namespace.'),
});

export type CheckoutResponse = z.infer<typeof CheckoutResponseSchema>;

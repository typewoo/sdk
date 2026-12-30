import { z } from 'zod';
import { CartItemResponseSchema } from '../cart-item/cart.item.schema.js';

/**
 * Metadata entry of an order item. Unlike in the cart, there is no `name` or
 * `display`: use `display_key` and `display_value`.
 */
export const OrderItemDataResponseSchema = z.looseObject({
  id: z.number().nullable().optional().meta({
    description:
      'Order item metadata ID. Null for an entry that no displayed metadata row backs, such as one an extension added.',
    since: '11.2',
  }),
  key: z.string().optional().describe('Metadata key.'),
  value: z.string().describe('Metadata value.'),
  display_key: z
    .string()
    .optional()
    .describe('Metadata key, formatted for display.'),
  display_value: z
    .string()
    .optional()
    .describe('Metadata value, formatted for display.'),
});

export type OrderItemDataResponse = z.infer<typeof OrderItemDataResponseSchema>;

/**
 * Line item of an order: a cart item, except for the shape of `item_data` and
 * without `parent_item_key`, `type` and `extensions`.
 */
export const OrderItemResponseSchema = CartItemResponseSchema.omit({
  parent_item_key: true,
  type: true,
  extensions: true,
}).extend({
  item_data: z
    .union([
      z.array(OrderItemDataResponseSchema),
      z.record(z.string(), OrderItemDataResponseSchema),
    ])
    .describe(
      'Metadata related to the item. Before WooCommerce 11.2, an object by metadata ID. `Object.values()` reads both.'
    ),
});

export type OrderItemResponse = z.infer<typeof OrderItemResponseSchema>;

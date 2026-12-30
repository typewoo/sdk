import { z } from 'zod';
import { CartItemResponseSchema } from '../cart-item/cart.item.schema.js';

/**
 * Metadata entry of an order item. WooCommerce 11.2 replaced `name` and
 * `display` with `key`, `display_key` and `display_value`, so which fields
 * are present depends on the store's WooCommerce version. Where `name` and
 * `display` are gone, use `display_key` and `display_value`.
 */
export const OrderItemDataResponseSchema = z.looseObject({
  id: z.number().nullable().optional().meta({
    description:
      'Order item metadata ID. Null for an entry that no displayed metadata row backs, such as one an extension added.',
    since: '11.2',
  }),
  key: z
    .string()
    .optional()
    .meta({ description: 'Metadata key.', since: '11.2' }),
  value: z.string().describe('Metadata value.'),
  display_key: z.string().optional().meta({
    description: 'Metadata key, formatted for display.',
    since: '11.2',
  }),
  display_value: z.string().optional().meta({
    description: 'Metadata value, formatted for display.',
    since: '11.2',
  }),
  name: z
    .string()
    .optional()
    .meta({ description: 'Name of the metadata.', removedIn: '11.2' }),
  display: z.string().optional().meta({
    description: 'How the metadata value should be displayed to the user.',
    removedIn: '11.2',
  }),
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
    .array(OrderItemDataResponseSchema)
    .describe('Metadata related to the item.'),
});

export type OrderItemResponse = z.infer<typeof OrderItemResponseSchema>;

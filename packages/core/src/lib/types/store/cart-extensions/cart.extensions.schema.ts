import { z } from 'zod';
import { CartResponseSchema } from '../cart/cart.schema.js';

/**
 * Cart extensions response: the cart, recalculated after the extension's
 * callback ran.
 */
export const CartExtensionsResponseSchema = CartResponseSchema.describe(
  'The cart, recalculated after the extension ran.'
);

export type CartExtensionsResponse = z.infer<
  typeof CartExtensionsResponseSchema
>;

import { z } from 'zod';
import { CartFeeResponseSchema } from '../cart/cart.fee.schema.js';

/** Fee of an order: a cart fee, but identified by a number. */
export const OrderFeeResponseSchema = CartFeeResponseSchema.extend({
  key: z.number().describe('ID of the fee item in the order.'),
});

export type OrderFeeResponse = z.infer<typeof OrderFeeResponseSchema>;

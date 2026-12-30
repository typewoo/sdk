import { z } from 'zod';
import { AdminProductReviewSchema } from './product-review.schema.js';

/** Response of a permanent review deletion (`force=true`, and in a batch). */
export const AdminProductReviewDeletedSchema = z.looseObject({
  deleted: z.boolean().describe('Always true.'),
  previous: AdminProductReviewSchema.describe('The review that was deleted.'),
});

export type AdminProductReviewDeleted = z.infer<
  typeof AdminProductReviewDeletedSchema
>;

/** A review moved to the trash comes back as it is now. */
export const AdminProductReviewDeleteResponseSchema = z.union([
  AdminProductReviewDeletedSchema,
  AdminProductReviewSchema,
]);

export type AdminProductReviewDeleteResponse = z.infer<
  typeof AdminProductReviewDeleteResponseSchema
>;

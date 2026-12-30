import { z } from 'zod';

/**
 * One item of the GET /products/custom-fields/names response.
 */
export const AdminProductCustomFieldNameSchema = z
  .string()
  .describe('Custom field name.');

export type AdminProductCustomFieldName = z.infer<
  typeof AdminProductCustomFieldNameSchema
>;

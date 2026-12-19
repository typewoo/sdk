import { z } from 'zod';

/**
 * Product attribute query parameters for listing
 */
export const AdminProductAttributeQueryParamsSchema = z.looseObject({
  context: z
    .enum(['view', 'edit'])
    .default('view')
    .optional()
    .describe(
      'Scope under which the request is made; determines fields present in response.'
    ),
  slug: z.array(z.string()).optional().meta({
    description:
      'Limit result set to attributes with a specific slug. The "pa_" prefix is optional.',
    since: '11.4',
  }),
});

export type AdminProductAttributeQueryParams = z.infer<
  typeof AdminProductAttributeQueryParamsSchema
>;

import { z } from 'zod';

export const ProductEmbeddedAttributeResponseSchema = z.looseObject({
  id: z.number(),
  name: z.string(),
  taxonomy: z
    .string()
    .nullable()
    .describe(
      'The attribute taxonomy, or null if the attribute is not taxonomy based.'
    ),
  has_variations: z.boolean(),
  terms: z.array(
    z.looseObject({
      id: z.number(),
      name: z.string(),
      slug: z.string(),
      // Only sent when the product sets a default for this attribute.
      default: z
        .boolean()
        .optional()
        .describe('If this is a default attribute'),
    })
  ),
});

export type ProductEmbeddedAttributeResponse = z.infer<
  typeof ProductEmbeddedAttributeResponseSchema
>;

export const ProductEmbeddedVariationResponseSchema = z.looseObject({
  id: z.number(),
  attributes: z.array(
    z.looseObject({
      name: z.string(),
      value: z.string().nullable().describe('`null` when any value will do.'),
    })
  ),
});

export type ProductEmbeddedVariationResponse = z.infer<
  typeof ProductEmbeddedVariationResponseSchema
>;

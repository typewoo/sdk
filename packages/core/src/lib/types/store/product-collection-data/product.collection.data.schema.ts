import { z } from 'zod';
import { ProductCollectionDataAttributeCountsResponseSchema } from './product.collection.data.attribute.counts.schema.js';
import { ProductCollectionDataPriceRangeResponseSchema } from './product.collection.data.price.range.schema.js';
import { ProductCollectionDataRatingCountsResponseSchema } from './product.collection.data.rating.counts.schema.js';
import { ProductCollectionDataTaxonomyCountsResponseSchema } from './product.collection.data.taxonomy.counts.schema.js';

export const ProductCollectionDataResponseSchema = z.looseObject({
  price_range: ProductCollectionDataPriceRangeResponseSchema.nullable()
    .optional()
    .describe(
      'Min and max prices found in collection of products, provided using the smallest unit of the currency.'
    ),
  attribute_counts: z
    .array(ProductCollectionDataAttributeCountsResponseSchema)
    .nullable()
    .describe('Returns number of products within attribute terms.'),
  rating_counts: z
    .array(ProductCollectionDataRatingCountsResponseSchema)
    .nullable()
    .describe('Returns number of products with each average rating.'),
  taxonomy_counts: z
    .array(ProductCollectionDataTaxonomyCountsResponseSchema)
    .nullable()
    .describe('Returns number of products within taxonomy terms.'),
  stock_status_counts: z
    .array(
      z.looseObject({
        status: z.string().describe('Status'),
        // Straight from the database, so a string, though WC documents a number.
        count: z
          .union([z.number(), z.string()])
          .describe('Number of products. WooCommerce sends it as a string.'),
      })
    )
    .nullable()
    .optional()
    .describe('Returns number of products with each stock status.'),
});

export type ProductCollectionDataResponse = z.infer<
  typeof ProductCollectionDataResponseSchema
>;

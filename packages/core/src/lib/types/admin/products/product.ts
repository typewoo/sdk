import { z } from 'zod';
import { AdminMetaDataSchema } from '../meta-data.schema.js';

export const AdminProductMetaData = AdminMetaDataSchema;

/** Image of a variation, or one sent in a product request. */
export const AdminProductBaseImage = z.object({
  id: z.number(),
  date_created: z.string(),
  date_created_gmt: z.string(),
  date_modified: z.string(),
  date_modified_gmt: z.string(),
  src: z.string(),
  name: z.string(),
  alt: z.string(),
});

/** Image of a product. */
export const AdminProductImage = AdminProductBaseImage.extend({
  srcset: z
    .string()
    .optional()
    .describe('Image `srcset`, for responsive images.'),
  sizes: z
    .string()
    .optional()
    .describe('Image `sizes`, for responsive images.'),
  thumbnail: z.string().optional().describe('Thumbnail URL.'),
});

export const AdminProductDimensions = z.object({
  length: z.string().optional().describe('Product length (in).'),
  width: z.string().optional().describe('Product width (in).'),
  height: z.string().optional().describe('Product height (in).'),
});

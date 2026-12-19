import { z } from 'zod';
import { ProductCategoryRequestSchema } from '../product-category/product.category.query.schema.js';

/**
 * Query params for listing product brands; WooCommerce accepts the same ones
 * as for product categories.
 */
export const ProductBrandRequestSchema = ProductCategoryRequestSchema.extend(
  {}
);

export type ProductBrandRequest = z.input<typeof ProductBrandRequestSchema>;

import { describe, it, expect } from 'vitest';
import { AdminSystemStatusSchema } from '../../../types/admin/system-status/index.js';
import { ProductResponseSchema } from '../../../types/store/product/index.js';

const actionScheduler =
  AdminSystemStatusSchema.shape.environment.shape.action_scheduler;

describe('system status action_scheduler (WooCommerce 11.4+)', () => {
  it('accepts the copy that ships with WooCommerce', () => {
    const result = actionScheduler.safeParse({
      loaded_version: '4.0.0',
      registered_version: '4.0.0',
      source_type: 'woocommerce',
      source_name: 'WooCommerce',
      source_path: '/var/www/html/wp-content/plugins/woocommerce/packages',
      is_risky: false,
    });
    expect(result.error).toBeUndefined();
  });

  it('accepts nulls when no copy is loaded', () => {
    const result = actionScheduler.safeParse({
      loaded_version: null,
      registered_version: null,
      source_type: null,
      source_name: null,
      source_path: null,
      is_risky: true,
    });
    expect(result.error).toBeUndefined();
  });

  it('is absent before WooCommerce 11.4', () => {
    expect(actionScheduler.safeParse(undefined).success).toBe(true);
  });
});

describe('store product global_unique_id (WooCommerce 11.4+)', () => {
  const field = ProductResponseSchema.shape.global_unique_id;

  it('accepts a value, an empty string and older stores without it', () => {
    for (const value of ['4006381333931', '', undefined]) {
      expect(field.safeParse(value).success).toBe(true);
    }
  });
});

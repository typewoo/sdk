import { describe, it, expect } from 'vitest';
import { CartItemResponseSchema } from '../../../types/store/cart-item/index.js';
import { OrderResponseSchema } from '../../../types/store/order/index.js';

const orderItemData =
  OrderResponseSchema.shape.items.unwrap().element.shape.item_data;
const cartItemData = CartItemResponseSchema.shape.item_data;

describe('store order item_data', () => {
  it('accepts the WooCommerce 11.2+ shape', () => {
    const result = orderItemData.safeParse([
      {
        id: 12,
        key: 'pa_color',
        value: 'blue',
        display_key: 'Color',
        display_value: '<p>Blue</p>',
      },
      // Entries added by an extension have no metadata row behind them.
      {
        id: null,
        key: 'gift',
        value: 'yes',
        display_key: 'Gift',
        display_value: 'Yes',
      },
    ]);
    expect(result.error).toBeUndefined();
  });

  it('still accepts the shape used before WooCommerce 11.2', () => {
    const result = orderItemData.safeParse([
      { name: 'Color', value: 'blue', display: 'Blue' },
    ]);
    expect(result.error).toBeUndefined();
  });
});

describe('store cart item_data', () => {
  it('accepts items with and without raw_key (WooCommerce 11.2+)', () => {
    const result = cartItemData.safeParse([
      { name: 'Color', value: 'blue', display: 'Blue' },
      { name: 'Color', value: 'blue', display: 'Blue', raw_key: 'pa_color' },
    ]);
    expect(result.error).toBeUndefined();
  });
});

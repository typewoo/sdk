import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAdmin, ok } from '../../helpers/live-clients.js';

const { admin } = createAdmin();
let orderId = 0;
let lineItemId = 0;

beforeAll(async () => {
  const [product] = await ok(admin.products.list({ sku: 'typewoo-fixture' }));
  const order = await ok(
    admin.orders.create({
      status: 'processing',
      billing: { first_name: 'Test', email: 'order-actions@example.com' },
      line_items: [{ product_id: product.id, quantity: 2 }],
    })
  );
  orderId = order.id;
  lineItemId = Number(order.line_items?.[0].id);
});

afterAll(async () => {
  if (orderId) await admin.orders.delete(orderId, true);
});

describe('Admin order actions — integration', () => {
  it('generates a receipt, then finds it', async () => {
    const receipt = await ok(admin.orders.generateReceipt(orderId));
    expect(receipt.receipt_url).toContain('http');
    expect(await ok(admin.orders.getReceipt(orderId))).toEqual(receipt);
  });

  it('lists the emails of an order and sends one', async () => {
    const templates = await ok(admin.orders.getEmailTemplates(orderId));
    expect(templates.map((t) => t.id)).toContain('customer_processing_order');

    const sent = await ok(
      admin.orders.sendEmail(orderId, {
        template_id: 'customer_processing_order',
      })
    );
    expect(sent.message).toBeTruthy();
  });

  it('sends the order details', async () => {
    const sent = await ok(admin.orders.sendOrderDetails(orderId));
    expect(sent.message).toBeTruthy();
  });

  it('lists the order statuses', async () => {
    const statuses = await ok(admin.orders.getStatuses());
    expect(statuses.map((s) => s.slug)).toContain('completed');
  });

  it('creates, lists and deletes a refund', async () => {
    const refund = await ok(
      admin.orders.createRefund(orderId, {
        amount: '1',
        api_refund: false,
        line_items: [{ id: lineItemId, quantity: 1, refund_total: 1 }],
      })
    );
    const refunds = await ok(admin.orders.listRefunds(orderId));
    expect(refunds.map((r) => r.id)).toEqual([refund.id]);

    await ok(admin.orders.deleteRefund(orderId, refund.id));
    expect(await ok(admin.orders.listRefunds(orderId))).toEqual([]);
  });

  it('lists the refunds of every order', async () => {
    const refunds = await ok(admin.refunds.list());
    const fixture = refunds.find((r) => r.reason === 'Fixture refund');
    expect(fixture?.parent_id).toBeGreaterThan(0);
    expect(fixture?.shipping_lines?.length).toBe(1);
  });

  it('reads an order with every kind of line', async () => {
    const refunds = await ok(admin.refunds.list());
    const fixture = refunds.find((r) => r.reason === 'Fixture refund');
    const order = await ok(admin.orders.get(Number(fixture?.parent_id)));
    expect(order.fee_lines?.length).toBe(1);
    expect(order.coupon_lines?.length).toBe(1);
    expect(order.tax_lines?.length).toBe(1);
  });
});

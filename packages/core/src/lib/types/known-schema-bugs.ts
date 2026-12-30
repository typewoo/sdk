/**
 * Request parameters that WooCommerce also lists in its response schema, but
 * never returns. The SDK declares them on the request types only.
 */
export function requestOnlyFields(...fields: string[]) {
  return fields.map((field) => ({
    field,
    reason: 'A request parameter; WC never returns it.',
    driftKinds: ['missing-in-sdk'],
  }));
}

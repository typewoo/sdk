import { describe, expect, it } from 'vitest';

// @ts-expect-error -- .mjs module without types
import { matchRoute } from '../live/match-route.mjs';

const ROUTES = [
  '/wc/store/v1/products',
  '/wc/store/v1/products/(?P<slug>[\\S]+)',
  '/wc/store/v1/products/attributes',
  '/wc/store/v1/products/attributes/(?P<attribute_id>[\\d]+)/terms',
  '/wc/v3/settings/(?P<group_id>[\\w-]+)',
  '/wc/v3/settings/batch',
];

describe('matchRoute', () => {
  it.each([
    ['/wp-json/wc/store/v1/products?per_page=1', '/wc/store/v1/products'],
    ['http://localhost:8080/wp-json/wc/store/v1/products/', ROUTES[0]],
    ['/wp-json/wc/store/v1/products/my-hoodie', ROUTES[1]],
  ])('reads %s', (url, route) => {
    expect(matchRoute(url, ROUTES)).toBe(route);
  });

  it.each([
    ['/wp-json/wc/store/v1/products/attributes', ROUTES[2]],
    ['/wp-json/wc/store/v1/products/attributes/5/terms', ROUTES[3]],
    ['/wp-json/wc/v3/settings/batch', ROUTES[5]],
  ])('prefers the most specific route for %s', (url, route) => {
    expect(matchRoute(url, ROUTES)).toBe(route);
  });

  it('returns null for a route that is not registered', () => {
    expect(matchRoute('/wp-json/typewoo/v1/auth/token', ROUTES)).toBeNull();
  });
});

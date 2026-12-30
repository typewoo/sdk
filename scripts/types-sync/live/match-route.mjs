/**
 * Finds the WooCommerce route that a request URL belongs to.
 *
 * Routes are written as WordPress publishes them, with PHP named groups:
 * `/wc/v3/products/(?P<id>[\d]+)`.
 */

const PARAM = /\(\?P<\w+>[^)]*\)/g;

/** `http://store/wp-json/wc/v3/orders/12?force=true` → `/wc/v3/orders/12` */
export function restPath(url) {
  const { pathname } = new URL(url, 'http://localhost');
  const start = pathname.indexOf('/wp-json/');
  const path = start === -1 ? pathname : pathname.slice(start + 8);
  return decodeURIComponent(path).replace(/\/+$/, '');
}

/** Characters of a route that are not part of a parameter. */
export function literalLength(route) {
  return route.replace(PARAM, '').length;
}

/**
 * The route with the most literal text wins, so `/products/attributes` is not
 * taken for the product with slug "attributes".
 *
 * @param {string} url full URL or path, with or without `/wp-json`
 * @param {string[]} routes
 * @returns {string | null}
 */
export function matchRoute(url, routes) {
  const path = restPath(url);
  let best = null;
  for (const route of routes) {
    if (!new RegExp(`^${route.replaceAll('(?P<', '(?<')}$`).test(path)) {
      continue;
    }
    if (best === null || literalLength(route) > literalLength(best)) {
      best = route;
    }
  }
  return best;
}

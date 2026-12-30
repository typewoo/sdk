/**
 * Compares a response body, as a real store sent it, with our Zod schema.
 *
 * `safeParse` alone is not enough: our response schemas are loose, so it
 * accepts fields we never declared. The body is therefore also walked next to
 * the JSON Schema of the Zod schema.
 *
 * Field paths: `items[].id` for list elements, `rates.*.id` for records.
 */

import { z } from 'zod';

import { matchRoute } from './match-route.mjs';

/** WordPress adds these to any admin response; they are not WooCommerce's. */
const IGNORED_FIELDS = new Set(['_links']);

/** Routes whose batch items are not the items of the parent route. */
const BATCH_ITEM_ROUTE = {
  '/wc/v3/settings/batch': '/wc/v3/settings/(?P<group_id>[\\w-]+)',
};

const jsonSchemas = new WeakMap();

function jsonSchemaOf(zod) {
  let schema = jsonSchemas.get(zod);
  if (!schema) {
    schema = z.toJSONSchema(zod, { io: 'output', unrepresentable: 'any' });
    jsonSchemas.set(zod, schema);
  }
  return schema;
}

/** The alternatives of a node: itself, or the branches of a union. */
function branchesOf(node, root) {
  if (!node || typeof node !== 'object') return [];
  if (node.$ref) {
    const target = node.$ref
      .replace(/^#\/?/, '')
      .split('/')
      .filter(Boolean)
      .reduce((at, key) => at?.[key], root);
    return branchesOf(target, root);
  }
  const union = node.anyOf ?? node.oneOf;
  if (union) return union.flatMap((branch) => branchesOf(branch, root));
  if (node.allOf) {
    // `z.intersection`: one shape made of several parts.
    const parts = node.allOf.flatMap((part) => branchesOf(part, root));
    return [
      {
        type: 'object',
        properties: Object.assign({}, ...parts.map((p) => p.properties)),
      },
    ];
  }
  return [node];
}

/** What a node says about its children, over all its branches. */
function childrenOf(node, root) {
  const properties = {};
  const items = [];
  const values = [];
  for (const branch of branchesOf(node, root)) {
    for (const [name, child] of Object.entries(branch.properties ?? {})) {
      (properties[name] ??= []).push(child);
    }
    if (isDescribed(branch.items)) items.push(branch.items);
    if (isDescribed(branch.additionalProperties)) {
      values.push(branch.additionalProperties);
    }
  }
  const merge = (nodes) =>
    nodes.length > 1 ? { anyOf: nodes } : nodes[0] ?? null;
  return {
    properties: new Map(
      Object.entries(properties).map(([name, nodes]) => [name, merge(nodes)])
    ),
    items: merge(items),
    values: merge(values),
  };
}

/** `{}` and `true` accept anything, so they describe nothing. */
function isDescribed(node) {
  return !!node && typeof node === 'object' && Object.keys(node).length > 0;
}

/** The start of an answer that is text, e.g. a PHP or database error. */
const excerpt = (text) =>
  text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);

const join = (path, name) => (path ? `${path}.${name}` : name);

/**
 * @param {import('zod').ZodType} zod schema of the body, or of one list item
 * @param {unknown} body
 * @returns {{
 *   issues: { rule: 'mismatch' | 'undeclared', path: string, message: string }[],
 *   seen: string[],  // declared fields the body had
 *   open: string[],  // free-form values that had fields of their own
 * }}
 */
export function compareBody(zod, body) {
  const root = jsonSchemaOf(zod);
  // As in the drift check, a list is registered as the schema of its items.
  const bodies = Array.isArray(body) && root.type !== 'array' ? body : [body];

  const issues = new Map();
  const seen = new Set();
  const open = new Set();
  const report = (rule, path, message) =>
    issues.set(`${rule} ${path} ${message}`, { rule, path, message });

  const walk = (node, value, path) => {
    if (value === null || typeof value !== 'object') return;
    const children = childrenOf(node, root);

    if (Array.isArray(value)) {
      if (children.items) {
        for (const item of value) walk(children.items, item, `${path}[]`);
      } else if (value.some((item) => item && typeof item === 'object')) {
        open.add(path);
      }
      return;
    }

    if (children.properties.size === 0 && !children.values) {
      if (Object.keys(value).length > 0) open.add(path);
      return;
    }
    for (const [name, child] of Object.entries(value)) {
      if (IGNORED_FIELDS.has(name)) continue;
      const fieldPath = join(path, name);
      if (children.properties.has(name)) {
        seen.add(fieldPath);
        walk(children.properties.get(name), child, fieldPath);
      } else if (children.values) {
        walk(children.values, child, join(path, '*'));
      } else {
        report(
          'undeclared',
          fieldPath,
          'WooCommerce sends it, we do not declare it'
        );
      }
    }
  };

  for (const item of bodies) {
    const parsed = zod.safeParse(item);
    if (!parsed.success && item === body && typeof body === 'string' && body) {
      report('mismatch', '', `not JSON: ${excerpt(body)}`);
      continue;
    }
    for (const issue of parsed.error?.issues ?? []) {
      const path = issue.path.reduce(
        (at, key) => (typeof key === 'number' ? `${at}[]` : join(at, key)),
        ''
      );
      report('mismatch', path, issue.message);
    }
    walk(root, item, '');
  }

  return { issues: [...issues.values()], seen: [...seen], open: [...open] };
}

/**
 * Every field of a schema, with the paths `compareBody` uses.
 *
 * @returns {{ path: string, since?: string, removedIn?: string }[]}
 */
export function declaredFields(zod) {
  const root = jsonSchemaOf(zod);
  const fields = new Map();

  const visit = (node, path, parents, versions) => {
    const own = branchesOf(node, root);
    if (own.some((branch) => parents.includes(branch))) return; // contains itself
    const inside = [...parents, ...own];
    const { properties, items, values } = childrenOf(node, root);
    for (const [name, child] of properties) {
      if (IGNORED_FIELDS.has(name)) continue;
      const fieldPath = join(path, name);
      // A field is not there before, or after, the field it is in.
      const { since = versions.since, removedIn = versions.removedIn } = child;
      fields.set(fieldPath, {
        path: fieldPath,
        ...(since && { since }),
        ...(removedIn && { removedIn }),
      });
      visit(child, fieldPath, inside, { since, removedIn });
    }
    if (items) visit(items, path ? `${path}[]` : '', inside, versions);
    if (values) visit(values, join(path, '*'), inside, versions);
  };

  visit(root, '', [], {});
  return [...fields.values()];
}

/** The registered response of a route, for the method it is called with. */
export function responseEntry(registry, method, route) {
  const entries = registry.filter(
    (e) => e.kind === 'response' && e.route === route
  );
  return (
    entries.find((e) => e.method === method) ?? entries.find((e) => !e.method)
  );
}

/**
 * The registered responses that the items of a batch route have, e.g. those of
 * `/wc/v3/orders` for `/wc/v3/orders/batch`.
 */
export function batchItemEntries(registry, route) {
  const parent = BATCH_ITEM_ROUTE[route] ?? route.replace(/\/batch$/, '');
  const item = responseEntry(registry, 'POST', parent);
  // Some resources answer a deletion differently, on their single-item route.
  const deleted = registry.find(
    (e) =>
      e.kind === 'response' &&
      e.method === 'DELETE' &&
      e.route.startsWith(`${parent}/(?P<`) &&
      !e.route.slice(parent.length + 1).includes('/')
  );
  return { create: item, update: item, delete: deleted ?? item };
}

/**
 * Compares one response with the registry, and the items of a batch with the
 * schema of the route each belongs to.
 *
 * @param {{ method: string, url: string, body: unknown, requestBody?: any }} response
 * @param {object[]} registry SCHEMA_MAP
 * @returns {object[]} one result per compared body; none for unknown routes.
 *   `method` is `BATCH` for batch items, which don't count as calling the
 *   route itself.
 */
export function compareResponse({ method, url, body, requestBody }, registry) {
  const routes = [...new Set(registry.map((e) => e.route))];
  const route = matchRoute(url, routes);
  const entry = route && responseEntry(registry, method, route);
  if (!entry) return [];

  const result = (calledWith, at, compared) => ({
    method: calledWith,
    surface: at.surface,
    route: at.route,
    schema: at.name,
    ...compared,
  });

  if (entry.noBody?.includes(`${method} ${route}`)) {
    const isEmpty = body === '' || body === null || body === undefined;
    const issue = {
      rule: 'mismatch',
      path: '<body>',
      message: 'registered as answering without a body (`noBody`), but has one',
    };
    return [
      result(method, entry, {
        list: false,
        issues: isEmpty ? [] : [issue],
        seen: [],
        open: [],
      }),
    ];
  }

  const compare = (calledWith, at, value) =>
    result(calledWith, at, {
      list: Array.isArray(value),
      ...compareBody(at.zod, value),
    });

  const results = [compare(method, entry, body)];
  if (!route.endsWith('/batch')) return results;

  if (Array.isArray(body?.responses)) {
    body.responses.forEach((response, i) => {
      if (response.status < 200 || response.status > 299) return;
      const request = requestBody?.requests?.[i];
      const itemRoute = request && matchRoute(request.path, routes);
      const itemEntry =
        itemRoute &&
        responseEntry(registry, request.method ?? 'POST', itemRoute);
      if (itemEntry) results.push(compare('BATCH', itemEntry, response.body));
    });
    return results;
  }

  const itemEntries = batchItemEntries(registry, route);
  for (const [operation, at] of Object.entries(itemEntries)) {
    if (!at) continue;
    // A failed item is `{ id, error }`.
    const items = (body?.[operation] ?? []).filter((item) => !item?.error);
    if (items.length > 0) results.push(compare('BATCH', at, items));
  }
  return results;
}

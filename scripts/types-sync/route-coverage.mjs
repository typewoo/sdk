/**
 * Route-coverage check. Detects upstream routes the SDK does not model.
 *
 * Pairs with the registry-completeness test (which enforces SDK→upstream
 * mapping). This module enforces the reverse direction: every upstream route
 * must be either registered in schema-map.ts or explicitly allowlisted.
 */

import { readFileSync } from 'node:fs';

/**
 * Load and validate the route allowlist. Missing file → empty allowlist.
 * Each entry must have a non-empty reason and an addedAt date so the
 * allowlist remains auditable rather than becoming a graveyard.
 *
 * @param {string} filePath Absolute path to route-allowlist.json
 * @returns {Set<string>} Set of "surface|route" keys
 */
export function loadRouteAllowlist(filePath) {
  let raw;
  try {
    raw = JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return new Set();
    throw err;
  }

  if (!raw || !Array.isArray(raw.entries)) {
    throw new Error('route-allowlist.json: `entries` must be an array');
  }

  const set = new Set();
  for (const entry of raw.entries) {
    if (!entry || typeof entry.surface !== 'string' || !entry.surface) {
      throw new Error(
        'route-allowlist.json: each entry needs a non-empty `surface`'
      );
    }
    if (typeof entry.route !== 'string' || !entry.route) {
      throw new Error(
        `route-allowlist.json: ${entry.surface} entry is missing \`route\``
      );
    }
    if (typeof entry.reason !== 'string' || entry.reason.trim() === '') {
      throw new Error(
        `route-allowlist.json: ${entry.surface}|${entry.route} needs a non-empty \`reason\``
      );
    }
    if (typeof entry.addedAt !== 'string' || !entry.addedAt) {
      throw new Error(
        `route-allowlist.json: ${entry.surface}|${entry.route} needs \`addedAt\` (YYYY-MM-DD)`
      );
    }
    set.add(`${entry.surface}|${entry.route}`);
  }
  return set;
}

/**
 * Load the `params` section of the allowlist: parameters of a registered
 * route that the SDK deliberately has no schema for. Fields are listed one by
 * one, so a parameter WooCommerce adds later is still reported.
 *
 * @param {string} filePath Absolute path to route-allowlist.json
 * @returns {Map<string, Set<string>>} "surface|route|kind" → field names
 */
export function loadParamAllowlist(filePath) {
  let raw;
  try {
    raw = JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return new Map();
    throw err;
  }

  const map = new Map();
  for (const entry of raw?.params ?? []) {
    const id = `${entry?.surface}|${entry?.route}|${entry?.kind}`;
    const missing = ['surface', 'route', 'kind', 'reason', 'addedAt'].find(
      (k) => typeof entry?.[k] !== 'string' || entry[k].trim() === ''
    );
    if (missing) {
      throw new Error(
        `route-allowlist.json: params ${id} needs \`${missing}\``
      );
    }
    if (!PARAM_KINDS.includes(entry.kind)) {
      throw new Error(
        `route-allowlist.json: params ${id} \`kind\` must be query or request`
      );
    }
    if (!Array.isArray(entry.fields) || entry.fields.length === 0) {
      throw new Error(
        `route-allowlist.json: params ${id} needs a non-empty \`fields\` array`
      );
    }
    map.set(id, new Set([...(map.get(id) ?? []), ...entry.fields]));
  }
  return map;
}

const PARAM_KINDS = ['query', 'request'];

/** Top-level parameters WC accepts on a route, without its path params. */
function upstreamParams(route, upstreamRoute, kind) {
  const pathParams = new Set(
    [...route.matchAll(/\(\?P<(\w+)>/g)].map((m) => m[1])
  );
  const params = new Map();
  for (const method of Object.values(upstreamRoute?.[kind] ?? {})) {
    for (const [name, def] of Object.entries(method?.fields ?? {})) {
      if (name === 'context' || pathParams.has(name)) continue;
      if (/[.[]/.test(name)) continue; // nested: its parent is reported
      if (!params.has(name)) params.set(name, def);
    }
  }
  return params;
}

/**
 * Report parameters of registered routes that nothing compares. A route counts
 * as covered once any schema is registered for it, so a route with only a
 * response schema would otherwise hide every query or body parameter WC adds.
 *
 * @param {object} snapshot The captured upstream snapshot
 * @param {Array<{surface: string, route: string, kind: string}>} registry
 * @param {Map<string, Set<string>>} allowlist See loadParamAllowlist
 * @returns {Array<object>} Drift records
 */
export function computeParamCoverage(snapshot, registry, allowlist) {
  const surfaces = snapshot?.surfaces ?? {};
  const mappedRoutes = new Set(registry.map((e) => `${e.surface}|${e.route}`));
  const mappedKinds = new Set(
    registry.map((e) => `${e.surface}|${e.route}|${e.kind}`)
  );
  const drifts = [];

  for (const key of [...mappedRoutes].sort()) {
    const split = key.indexOf('|');
    const surface = key.slice(0, split);
    const route = key.slice(split + 1);
    for (const kind of PARAM_KINDS) {
      if (mappedKinds.has(`${key}|${kind}`)) continue;
      // WC publishes the single-item args for batch routes; those are compared
      // on the item's own create and update routes.
      if (kind === 'request' && route.endsWith('/batch')) continue;
      const allowed = allowlist.get(`${key}|${kind}`);
      const params = upstreamParams(route, surfaces[surface]?.[route], kind);
      for (const [field, def] of [...params].sort()) {
        if (allowed?.has(field)) continue;
        drifts.push({
          surface,
          route,
          kind,
          field,
          driftKind: 'param-missing-sdk',
          severity: 'error',
          sdk: null,
          upstream: { type: def.type, description: def.description },
        });
      }
    }
  }

  // Entries that no longer hide anything: WC dropped the parameter, or the
  // route has a schema for this kind now.
  for (const [key, fields] of [...allowlist].sort()) {
    const surface = key.slice(0, key.indexOf('|'));
    const kind = key.slice(key.lastIndexOf('|') + 1);
    const route = key.slice(key.indexOf('|') + 1, key.lastIndexOf('|'));
    const params = upstreamParams(route, surfaces[surface]?.[route], kind);
    for (const field of [...fields].sort()) {
      if (params.has(field) && !mappedKinds.has(key)) continue;
      drifts.push({
        surface,
        route,
        kind,
        field,
        driftKind: 'allowlist-stale',
        severity: 'warn',
        sdk: null,
        upstream: null,
      });
    }
  }
  return drifts;
}

/**
 * Report registered routes whose response nothing compares. Like parameters, a
 * missing response schema would otherwise be hidden by any other schema that
 * is registered for the route.
 *
 * There is no allowlist: when WC publishes nothing usable, register the schema
 * with `noUpstreamSchema` or `wrongUpstreamSchema` and a reason.
 *
 * @param {object} snapshot The captured upstream snapshot
 * @param {Array<{surface: string, route: string, kind: string}>} registry
 * @returns {Array<object>} Drift records
 */
export function computeResponseCoverage(snapshot, registry) {
  const key = (e) => `${e.surface}|${e.route}`;
  const withResponse = new Set(
    registry.filter((e) => e.kind === 'response').map(key)
  );
  const missing = new Map(
    registry
      .filter((e) => !withResponse.has(key(e)))
      // A route WC no longer has is reported as `route-missing-upstream`.
      .filter((e) => snapshot?.surfaces?.[e.surface]?.[e.route])
      .map((e) => [key(e), e])
  );
  return [...missing.keys()].sort().map((k) => ({
    surface: missing.get(k).surface,
    route: missing.get(k).route,
    kind: 'response',
    field: '<endpoint>',
    driftKind: 'response-missing-sdk',
    severity: 'error',
    sdk: null,
    upstream: null,
  }));
}

/**
 * Compare upstream routes against registry coverage and return drift records
 * for any route that is neither registered nor allowlisted. Emits one
 * `route-missing-sdk` record per gap, severity `error`.
 *
 * @param {object} snapshot The captured upstream snapshot
 * @param {Array<{surface: string, route: string}>} registry SCHEMA_MAP entries
 * @param {Set<string>} allowlist Set of "surface|route" keys
 * @returns {Array<object>} Drift records
 */
export function computeRouteCoverage(snapshot, registry, allowlist) {
  const mappedRoutes = new Set(registry.map((e) => `${e.surface}|${e.route}`));
  const drifts = [];
  const surfaces = snapshot?.surfaces ?? {};
  for (const surface of Object.keys(surfaces).sort()) {
    for (const route of Object.keys(surfaces[surface]).sort()) {
      const key = `${surface}|${route}`;
      if (mappedRoutes.has(key)) continue;
      if (allowlist.has(key)) continue;
      drifts.push({
        surface,
        route,
        kind: 'coverage',
        field: '<route>',
        driftKind: 'route-missing-sdk',
        severity: 'error',
        sdk: null,
        upstream: { route },
      });
    }
  }

  // An allowlist entry that matches no upstream route is either a typo
  // (so the route it meant is still reported) or a route WC has removed.
  for (const key of [...allowlist].sort()) {
    const [surface, route] = key.split('|');
    if (surfaces[surface]?.[route]) continue;
    drifts.push({
      surface,
      route,
      kind: 'coverage',
      field: '<route>',
      driftKind: 'allowlist-stale',
      severity: 'warn',
      sdk: null,
      upstream: null,
    });
  }
  return drifts;
}

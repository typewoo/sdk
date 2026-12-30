/**
 * What the live suites did not reach. Each spec checks the responses it gets;
 * this looks at all of them together, for:
 *
 * - declared fields that no response contained: a typo, a field WooCommerce
 *   no longer sends, or test data that is missing
 * - free-form values that had fields, which nothing compared
 * - SDK endpoints that no test called, or that only answered with empty lists
 * - services that promise a list for one item, or the other way round
 * - exemptions that are no longer needed
 */

import { compareVersions } from '../field-versions.mjs';
import { declaredFields } from './compare-body.mjs';
import { routesOfEndpoint } from './service-endpoints.mjs';

/** Endpoints outside WooCommerce's APIs, e.g. the Typewoo plugin's auth. */
const isWooCommerce = (path) => /^\/wc(-analytics)?\//.test(path);

/**
 * @param {object} input
 * @param {string[]} input.specs live specs that exist, e.g. `flow/a.spec.ts`
 * @param {object[]} input.recordings what `createRecording` wrote, with `spec`
 * @param {object[]} input.endpoints from `readServiceEndpoints`
 * @param {object[]} input.registry SCHEMA_MAP
 * @param {object} input.exemptions from `loadLiveExemptions`
 */
export function computeLiveCoverage({
  specs,
  recordings,
  endpoints,
  registry,
  exemptions,
}) {
  const findings = [];
  const report = (severity, kind, subject, message) =>
    findings.push({ severity, kind, subject, message });

  // Recordings of deleted specs would hide gaps; missing ones would show
  // hundreds of gaps that are not there.
  const current = recordings.filter((r) => specs.includes(r.spec));
  for (const spec of specs) {
    if (!current.some((r) => r.spec === spec)) {
      report('error', 'not-recorded', spec, 'run all live suites first');
    }
  }
  const versions = [
    ...new Set(current.map((r) => r.wcVersion).filter(Boolean)),
  ];
  const [wcVersion] = versions;
  if (findings.length === 0 && versions.length > 1) {
    report(
      'error',
      'not-recorded',
      'one WooCommerce version',
      `the suites ran on ${versions.join(' and ')}; run them all on one`
    );
  }
  if (findings.length === 0 && !wcVersion) {
    report(
      'error',
      'not-recorded',
      'the WooCommerce version',
      'no live test called /wc/v3/system_status'
    );
  }
  if (findings.length > 0) return { findings, wcVersion: null };

  const calls = current.flatMap((r) => r.calls);
  const responses = registry.filter((e) => e.kind === 'response');
  const usedExemptions = new Set(
    current.flatMap((r) =>
      Object.entries(r.fields).flatMap(([schema, { exempted }]) =>
        exemptions.undeclared.filter(
          (e) => e.schema === schema && exempted.includes(e.field)
        )
      )
    )
  );

  // ── Fields ────────────────────────────────────────────────────────────────
  // `.describe()` copies a schema but keeps its definition, so both names
  // stand for one shape.
  const shapes = new Map();
  for (const { name, zod } of responses) {
    const shape = shapes.get(zod._zod.def) ?? { zod, names: new Set() };
    shape.names.add(name);
    shapes.set(zod._zod.def, shape);
  }

  for (const { zod, names } of shapes.values()) {
    const recorded = current.flatMap((r) =>
      Object.entries(r.fields)
        .filter(([schema]) => names.has(schema))
        .map(([, fields]) => fields)
    );
    const label = [...names].join(' / ');
    if (recorded.length === 0) {
      report(
        'error',
        'schema-never-seen',
        label,
        'no live test got a response'
      );
      continue;
    }
    const seen = new Set(recorded.flatMap((r) => r.seen.map(anyForm)));
    for (const path of new Set(recorded.flatMap((r) => r.open.map(anyForm)))) {
      const exemption = exemptions.open.find(
        (e) => names.has(e.schema) && e.field === path
      );
      if (exemption) usedExemptions.add(exemption);
      else {
        report(
          'error',
          'value-not-compared',
          `${label} ${path}`,
          'declared as free-form, but WooCommerce sent fields in it'
        );
      }
    }

    const missing = [];
    for (const field of declaredFields(zod)) {
      const { since, removedIn } = field;
      const path = anyForm(field.path);
      if (since && compareVersions(wcVersion, since) < 0) continue;
      if (removedIn && compareVersions(wcVersion, removedIn) >= 0) continue;
      if (seen.has(path) || missing.includes(path)) continue;
      // Its children were not seen either; naming the parent is enough.
      if (missing.some((parent) => isInside(path, parent))) continue;
      missing.push(path);
      const exemption = exemptions.unseen.find(
        (e) => names.has(e.schema) && e.field === path
      );
      if (exemption) usedExemptions.add(exemption);
      else {
        report(
          'error',
          'field-never-seen',
          `${label} ${path}`,
          'no live response contained it'
        );
      }
    }
  }

  // ── Endpoints ─────────────────────────────────────────────────────────────
  const routes = [...new Set(responses.map((e) => e.route))];
  for (const { service, member, method, path, error, list } of endpoints) {
    if (path === null) {
      report('error', 'endpoint-unknown', `${service}.${member}`, error);
      continue;
    }
    if (!isWooCommerce(path)) continue;
    const subject = `${method} ${path} (${service}.${member})`;
    const possible = routesOfEndpoint(path, routes);
    if (possible.length === 0) {
      report(
        'error',
        'endpoint-unknown',
        subject,
        'its route is not registered'
      );
      continue;
    }
    const answers = calls.filter(
      (c) => c.method === method && possible.includes(c.route)
    );
    if (answers.length > 0) {
      if (list !== undefined && answers.some((c) => c.list !== list)) {
        report(
          'error',
          'endpoint-list-mismatch',
          subject,
          list
            ? 'the service promises a list, WooCommerce sends one item'
            : 'the service promises one item, WooCommerce sends a list'
        );
      } else if (method === 'GET' && answers.every((c) => c.empty)) {
        report(
          'error',
          'endpoint-only-empty',
          subject,
          'every live response was an empty list'
        );
      }
      continue;
    }
    const exemption = exemptions.uncalled.find(
      (e) => e.method === method && possible.includes(e.route)
    );
    if (exemption) usedExemptions.add(exemption);
    else {
      report(
        'error',
        'endpoint-never-called',
        subject,
        'no live test called it'
      );
    }
  }

  // ── Exemptions ────────────────────────────────────────────────────────────
  for (const [section, entries] of Object.entries(exemptions)) {
    for (const entry of entries) {
      if (usedExemptions.has(entry)) continue;
      const subject =
        section === 'uncalled'
          ? `${entry.method} ${entry.route}`
          : `${entry.schema} ${entry.field}`;
      report(
        'warn',
        'exemption-stale',
        `${section}: ${subject}`,
        'no longer needed; remove it from live-exemptions.json'
      );
    }
  }

  return { findings, wcVersion };
}

/**
 * A value can be a list in some versions and an object in others, e.g.
 * `item_data[].key` and `item_data.*.key`. Seeing one of them is enough.
 */
function anyForm(path) {
  return path.replaceAll('.*', '[]');
}

function isInside(path, parent) {
  return ['.', '['].some((next) => path.startsWith(parent + next));
}

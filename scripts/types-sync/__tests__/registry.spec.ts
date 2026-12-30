/**
 * Registry tests: how SCHEMA_MAP is built from the schemaRegistry entries.
 *
 * Whether every route has the schemas it needs is checked by
 * `route-coverage.mjs` as part of `types:sync:check`.
 */

import { describe, expect, it } from 'vitest';

import { SCHEMA_MAP } from '../schema-map.js';

describe('types-sync registry', () => {
  it('checks a schema at each of its alsoAt routes', () => {
    const aliased = SCHEMA_MAP.filter((e) => e.alsoAt?.length);
    expect(aliased.length).toBeGreaterThan(0);
    for (const e of aliased) {
      for (const route of e.alsoAt ?? []) {
        expect(
          SCHEMA_MAP.some(
            (x) => x.zod === e.zod && x.route === route && x.kind === e.kind
          ),
          `${e.name} at ${route}`
        ).toBe(true);
      }
    }
  });

  it('no duplicate (route, kind, method) tuples', () => {
    const seen = new Map<string, string>();
    for (const e of SCHEMA_MAP) {
      const key = `${e.surface}|${e.route}|${e.kind}|${e.method ?? '-'}`;
      if (seen.has(key)) {
        expect.fail(
          `Duplicate registry entry for ${key}: ${seen.get(key)} and ${e.name}`
        );
      }
      seen.set(key, e.name);
    }
  });
});

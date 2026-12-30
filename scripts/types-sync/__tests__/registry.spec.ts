/**
 * Registry tests: how SCHEMA_MAP is built from the schemaRegistry entries.
 *
 * Whether every route has the schemas it needs is checked by
 * `route-coverage.mjs` as part of `types:sync:check`.
 */

import { describe, expect, it } from 'vitest';

import * as adminTypes from '../../../packages/core/src/lib/types/admin/index.js';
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

  // Vitest and the CLI list a module's exports in a different order, and the
  // live tests' recordings refer to schemas by name.
  it('names a schema with several export names after the first in the alphabet', () => {
    for (const { name, zod } of SCHEMA_MAP) {
      const names = Object.entries(adminTypes)
        .filter(([, value]) => value === zod)
        .map(([exportName]) => exportName)
        .sort();
      if (names.length > 1) expect(name).toBe(names[0]);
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

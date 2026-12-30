/**
 * Unit tests for field-versions.mjs.
 */

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

// @ts-expect-error -- .mjs module without types
import { checkFieldVersions } from '../field-versions.mjs';
// @ts-expect-error -- .mjs module without types
import { introspectZodSchema } from '../introspect-zod.mjs';

const entry = {
  surface: 'store',
  route: '/wc/store/v1/cart',
  kind: 'response',
};

/** Run the check with the given field paths published per version. */
function check(
  schema: z.ZodType,
  published: Record<string, string[] | null>,
  meta = {}
) {
  return checkFieldVersions({
    entry: { ...entry, ...meta },
    sdkFields: introspectZodSchema(schema, 'response').fields,
    upstreamByVersion: new Map(
      Object.entries(published).map(([version, paths]) => [
        version,
        paths && { fields: Object.fromEntries(paths.map((p) => [p, {}])) },
      ])
    ),
  });
}

describe('checkFieldVersions', () => {
  it('accepts a field declared with the version that added it', () => {
    const schema = z.object({
      id: z.number(),
      phone: z.string().optional().meta({ since: '11.2' }),
    });
    expect(
      check(schema, { '11.1.2': ['id'], '11.2.0': ['id', 'phone'] })
    ).toEqual([]);
  });

  it('accepts a version that falls between two snapshots', () => {
    const schema = z.object({ phone: z.string().meta({ since: '11.0' }) });
    expect(
      check(schema, { '10.7.0': ['id'], '11.1.1': ['id', 'phone'] })
    ).toEqual([]);
  });

  it('compares versions as numbers, not as text', () => {
    const schema = z.object({ phone: z.string().meta({ since: '11.10' }) });
    expect(
      check(schema, { '11.2.0': ['id'], '11.10.0': ['id', 'phone'] })
    ).toEqual([]);
  });

  it('accepts a field declared with the version that removed it', () => {
    const schema = z.object({
      name: z.string().optional().meta({ removedIn: '11.2' }),
    });
    expect(
      check(schema, { '11.1.2': ['id', 'name'], '11.2.0': ['id'] })
    ).toEqual([]);
  });

  it.each(['11.1', '11.3'])('fails on the wrong version (%s)', (since) => {
    const schema = z.object({ phone: z.string().meta({ since }) });
    const drifts = check(schema, {
      '11.1.2': ['id'],
      '11.2.0': ['id', 'phone'],
    });
    expect(drifts).toMatchObject([
      {
        field: 'phone',
        driftKind: 'version-mismatch',
        severity: 'error',
        upstream: { presentIn: ['11.2.0'], absentIn: ['11.1.2'] },
      },
    ]);
  });

  it('fails on something that is not a version', () => {
    const schema = z.object({ phone: z.string().meta({ since: '11.2+' }) });
    expect(check(schema, { '11.2.0': ['phone'] })).toMatchObject([
      { driftKind: 'version-mismatch', severity: 'error' },
    ]);
  });

  it('warns about a field that changed without declaring a version', () => {
    const schema = z.object({ phone: z.string().optional() });
    expect(
      check(schema, { '11.1.2': ['id'], '11.2.0': ['id', 'phone'] })
    ).toMatchObject([
      { field: 'phone', driftKind: 'version-undeclared', severity: 'warn' },
    ]);
  });

  it('accepts a field WooCommerce sent before it published it', () => {
    const schema = z.object({ id: z.number(), key: z.string() });
    const published = { '11.1.2': ['id'], '11.2.0': ['id', 'key'] };
    const [drift] = check(schema, published, {
      knownSchemaBugs: [
        {
          field: 'key',
          reason: 'Sent since 10.7.',
          driftKinds: ['version-undeclared'],
        },
      ],
    });
    expect(drift.severity).toBe('info');
  });

  it('needs the version only on the parent when a whole object is new', () => {
    const schema = z.object({
      items: z.array(z.object({ key: z.string() })).meta({ since: '11.2' }),
    });
    expect(
      check(schema, { '11.1.2': ['id'], '11.2.0': ['items', 'items[].key'] })
    ).toEqual([]);
  });

  it('reads the version of a nullable field', () => {
    const inside = z.object({
      id: z.number().meta({ since: '11.2' }).nullable(),
    });
    const outside = z.object({
      id: z.number().nullable().optional().meta({ since: '11.2' }),
    });
    for (const schema of [inside, outside]) {
      expect(
        check(schema, { '11.1.2': ['key'], '11.2.0': ['key', 'id'] })
      ).toEqual([]);
    }
  });

  it('ignores fields WooCommerce never publishes and missing endpoints', () => {
    const schema = z.object({ id: z.number(), extra: z.string() });
    expect(check(schema, { '11.1.2': null, '11.2.0': ['id'] })).toEqual([]);
  });
});

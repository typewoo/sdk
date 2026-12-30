import { describe, expect, it } from 'vitest';
import { z } from 'zod';

// @ts-expect-error -- .mjs module without types
import { computeLiveCoverage } from '../live/response-coverage.mjs';

const Thing = z.looseObject({
  id: z.number(),
  parent: z.looseObject({ name: z.string() }).optional(),
  fresh: z.string().optional().meta({ since: '11.5' }),
  gone: z.string().optional().meta({ removedIn: '11.0' }),
});
const entry = (route: string, name: string, zod: z.ZodType) => ({
  name,
  surface: 'admin',
  route,
  kind: 'response',
  zod,
});
const endpoint = (method: string, path: string, extra = {}) => ({
  service: 'ThingService',
  member: 'run',
  method,
  path,
  ...extra,
});
const exemption = { reason: 'needs a plugin', addedAt: '2026-12-30' };

type Finding = {
  severity: string;
  kind: string;
  subject: string;
  message: string;
};

function findings(overrides: Record<string, unknown> = {}): Finding[] {
  const { fields, calls, exemptions, ...rest } = overrides;
  return computeLiveCoverage({
    specs: ['integration/thing.spec.ts'],
    recordings: [
      {
        spec: 'integration/thing.spec.ts',
        wcVersion: '11.4.2',
        calls: calls ?? [{ method: 'GET', route: '/wc/v3/things', list: true }],
        fields: {
          ThingSchema: {
            seen: ['id', 'parent', 'parent.name'],
            open: [],
            exempted: [],
          },
          ...(fields as object),
        },
      },
    ],
    endpoints: [endpoint('GET', '/wc/v3/things')],
    registry: [entry('/wc/v3/things', 'ThingSchema', Thing)],
    exemptions: {
      undeclared: [],
      unseen: [],
      open: [],
      uncalled: [],
      ...(exemptions as object),
    },
    ...rest,
  }).findings;
}
const run = (overrides?: Record<string, unknown>) =>
  findings(overrides).map((f) => [f.severity, f.kind, f.subject]);
const seen = (paths: string[]) => ({
  ThingSchema: { seen: paths, open: [], exempted: [] },
});

describe('computeLiveCoverage', () => {
  it('finds nothing when everything was seen and called', () => {
    expect(run()).toEqual([]);
  });

  it('reports a declared field no response contained, once per parent', () => {
    expect(run({ fields: seen(['id']) })).toEqual([
      ['error', 'field-never-seen', 'ThingSchema parent'],
    ]);
  });

  it('skips fields the running WooCommerce version does not have', () => {
    expect(run({ fields: seen(['id', 'parent']) })).toEqual([
      ['error', 'field-never-seen', 'ThingSchema parent.name'],
    ]);
  });

  it('reports a schema no response used as one finding', () => {
    expect(
      run({
        registry: [
          entry('/wc/v3/things', 'ThingSchema', Thing),
          entry(
            '/wc/v3/others',
            'OtherSchema',
            z.looseObject({ id: z.number() })
          ),
        ],
      })
    ).toEqual([['error', 'schema-never-seen', 'OtherSchema']]);
  });

  it('counts a schema and its copy with another description as one', () => {
    expect(
      run({
        registry: [
          entry('/wc/v3/things', 'ThingSchema', Thing),
          entry('/wc/v3/copies', 'CopySchema', Thing.describe('A copy.')),
        ],
        fields: {
          ThingSchema: { seen: ['id'], open: [], exempted: [] },
          CopySchema: {
            seen: ['parent', 'parent.name'],
            open: [],
            exempted: [],
          },
        },
      })
    ).toEqual([]);
  });

  it('accepts either form of a value that is a list or an object', () => {
    const part = z.looseObject({ name: z.string() });
    const schema = z.looseObject({
      parts: z.union([z.array(part), z.record(z.string(), part)]),
    });
    const registry = [entry('/wc/v3/things', 'ThingSchema', schema)];
    for (const path of ['parts[].name', 'parts.*.name']) {
      expect(run({ registry, fields: seen(['parts', path]) })).toEqual([]);
    }
    expect(run({ registry, fields: seen(['parts']) })).toHaveLength(1);
  });

  const free = (exempted: string[]) => ({
    fields: {
      ThingSchema: {
        seen: ['id', 'parent', 'parent.name'],
        open: ['extra', 'parts.*.extra'],
        exempted: [],
      },
    },
    exemptions: {
      open: exempted.map((field) => ({
        schema: 'ThingSchema',
        field,
        ...exemption,
      })),
    },
  });

  it('reports a free-form value that had fields', () => {
    expect(run(free(['extra']))).toEqual([
      ['error', 'value-not-compared', 'ThingSchema parts[].extra'],
    ]);
  });

  it('accepts free-form values that are exempted, and reports the rest', () => {
    expect(run(free(['extra', 'parts[].extra']))).toEqual([]);
    expect(run(free(['extra', 'parts[].extra', 'id']))).toEqual([
      ['warn', 'exemption-stale', 'open: ThingSchema id'],
    ]);
  });

  it('reports an endpoint that only answered with empty lists', () => {
    const call = { method: 'GET', route: '/wc/v3/things', list: true };
    const empty = { ...call, empty: true };
    expect(run({ calls: [empty] })).toEqual([
      ['error', 'endpoint-only-empty', 'GET /wc/v3/things (ThingService.run)'],
    ]);
    expect(run({ calls: [empty, { ...call, empty: false }] })).toEqual([]);
  });

  it('accepts that deleting everything answers with an empty list', () => {
    expect(
      run({
        endpoints: [endpoint('DELETE', '/wc/v3/things')],
        calls: [
          { method: 'DELETE', route: '/wc/v3/things', list: true, empty: true },
        ],
      })
    ).toEqual([]);
  });

  it('reports an endpoint no test called', () => {
    expect(
      run({
        endpoints: [
          endpoint('GET', '/wc/v3/things'),
          endpoint('POST', '/wc/v3/things'),
        ],
      })
    ).toEqual([
      [
        'error',
        'endpoint-never-called',
        'POST /wc/v3/things (ThingService.run)',
      ],
    ]);
  });

  it.each([
    ['one item for a list', false, 'a list'],
    ['a list for one item', true, 'one item'],
  ])('reports a service that promises %s', (_, list, sent) => {
    const input = {
      endpoints: [endpoint('GET', '/wc/v3/things', { list })],
      calls: [{ method: 'GET', route: '/wc/v3/things', list: !list }],
    };
    expect(run(input)).toEqual([
      [
        'error',
        'endpoint-list-mismatch',
        'GET /wc/v3/things (ThingService.run)',
      ],
    ]);
    expect(findings(input)[0].message).toContain(`sends ${sent}`);
  });

  it('accepts a service that promises what was sent', () => {
    expect(
      run({ endpoints: [endpoint('GET', '/wc/v3/things', { list: true })] })
    ).toEqual([]);
  });

  it('reports an endpoint of a route that is not registered', () => {
    expect(
      run({
        endpoints: [
          endpoint('GET', '/wc/v3/things'),
          endpoint('GET', '/wc/v3/unknown'),
        ],
      })
    ).toEqual([
      ['error', 'endpoint-unknown', 'GET /wc/v3/unknown (ThingService.run)'],
    ]);
  });

  it('reports an endpoint that could not be read', () => {
    expect(
      run({
        endpoints: [
          endpoint('GET', '/wc/v3/things'),
          { ...endpoint('GET', ''), path: null, error: 'cannot read `x`' },
        ],
      })
    ).toEqual([['error', 'endpoint-unknown', 'ThingService.run']]);
  });

  it('leaves out endpoints that are not WooCommerce routes', () => {
    expect(
      run({
        endpoints: [
          endpoint('GET', '/wc/v3/things'),
          endpoint('POST', '/typewoo/v1/auth/token'),
        ],
      })
    ).toEqual([]);
  });

  it('accepts exemptions, and reports the ones not needed', () => {
    expect(
      run({
        fields: seen(['id']),
        endpoints: [
          endpoint('GET', '/wc/v3/things'),
          endpoint('POST', '/wc/v3/things'),
        ],
        exemptions: {
          unseen: [
            { schema: 'ThingSchema', field: 'parent', ...exemption },
            { schema: 'ThingSchema', field: 'id', ...exemption },
          ],
          uncalled: [
            { method: 'POST', route: '/wc/v3/things', ...exemption },
            { method: 'GET', route: '/wc/v3/things', ...exemption },
          ],
          undeclared: [{ schema: 'ThingSchema', field: 'x', ...exemption }],
        },
      })
    ).toEqual([
      ['warn', 'exemption-stale', 'undeclared: ThingSchema x'],
      ['warn', 'exemption-stale', 'unseen: ThingSchema id'],
      ['warn', 'exemption-stale', 'uncalled: GET /wc/v3/things'],
    ]);
  });

  it('only asks for the missing recordings when a spec has none', () => {
    expect(
      run({ specs: ['integration/thing.spec.ts', 'flow/checkout.spec.ts'] })
    ).toEqual([['error', 'not-recorded', 'flow/checkout.spec.ts']]);
  });

  it('asks for one run when the recordings are of different versions', () => {
    const recording = (spec: string, wcVersion: string | null) => ({
      spec,
      wcVersion,
      calls: [],
      fields: {},
    });
    expect(
      run({
        specs: ['a', 'b', 'c'],
        recordings: [
          recording('a', '10.7.0'),
          recording('b', null),
          recording('c', '11.4.2'),
        ],
      })
    ).toEqual([['error', 'not-recorded', 'one WooCommerce version']]);
  });

  it('ignores the recording of a spec that no longer exists', () => {
    const recordings = [
      {
        spec: 'integration/old.spec.ts',
        wcVersion: '1.0',
        calls: [],
        fields: {},
      },
    ];
    expect(run({ specs: [], recordings })).toEqual([
      ['error', 'not-recorded', 'the WooCommerce version'],
    ]);
  });
});

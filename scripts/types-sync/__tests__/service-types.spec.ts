import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

// @ts-expect-error -- .mjs module without types
import { readEndpoints } from '../live/service-endpoints.mjs';
// @ts-expect-error -- .mjs module without types
import { computeServiceTypes, readTypeAliases } from '../service-types.mjs';

const parse = (name: string, text: string) =>
  ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true);

const Thing = z.looseObject({ id: z.number() });
const ThingDeleted = z.looseObject({ deleted: z.boolean() });
const Other = z.looseObject({ id: z.number() });
const items = z.array(z.looseObject({})).optional();
const Batch = z.looseObject({ create: items, update: items, delete: items });
const Name = z.string();

const schemas: Record<string, z.ZodType> = {
  ThingSchema: Thing,
  ThingDeletedSchema: ThingDeleted,
  OtherSchema: Other,
  BatchSchema: Batch,
};
const aliases = readTypeAliases([
  parse(
    'types.ts',
    `export type Thing = z.infer<typeof ThingSchema>;
     export type ThingDeleted = z.infer<typeof ThingDeletedSchema>;
     export type SameThing = Thing;
     export type Other = z.infer<typeof OtherSchema>;
     export type Hand = { id: number };`
  ),
]);
const entry = (route: string, zod: z.ZodType, more = {}) => ({
  name: Object.keys(schemas).find((n) => schemas[n] === zod) ?? 'NameSchema',
  surface: 'admin',
  kind: 'response',
  route,
  zod,
  ...more,
});
const registry = [
  entry('/wc/v3/things', Thing),
  entry('/wc/v3/things/(?P<id>[\\d]+)', Thing, {
    noBody: ['PUT /wc/v3/things/(?P<id>[\\d]+)'],
  }),
  entry('/wc/v3/things/(?P<id>[\\d]+)', ThingDeleted, { method: 'DELETE' }),
  entry('/wc/v3/things/batch', Batch),
  entry('/wc/v3/things/names', Name),
  // Deleting a part may only move it to the trash; a batch always deletes.
  entry('/wc/v3/parts', Other),
  entry('/wc/v3/parts/(?P<id>[\\d]+)', z.union([ThingDeleted, Other]), {
    method: 'DELETE',
  }),
  entry('/wc/v3/parts/batch', Batch),
];

/** A batch call that promises this response for these operations. */
const batch = (response: string, request: string, at = 'things') =>
  `post<{ ${response} }, { ${request} }>('/wp-json/wc/v3/${at}/batch')`;

/** The fields reported for a service that makes this call. */
const check = (call: string) =>
  computeServiceTypes({
    endpoints: readEndpoints(
      parse(
        'thing.service.ts',
        `class ThingService {
          run(id: number, operations: { create?: Thing[]; delete?: number[] }) {
            return this.http.${call};
          }
        }`
      )
    ),
    registry,
    aliases,
    schemas: new Map(Object.entries(schemas)),
  }).map((d: { field: string; upstream: string; sdk: string }) => [
    d.field,
    d.sdk,
    d.upstream,
  ]);

describe('computeServiceTypes', () => {
  it.each([
    ['one', 'get<Thing>(`/wp-json/wc/v3/things/${id}`)'],
    ['a list', "get<Thing[]>('/wp-json/wc/v3/things')"],
    ['another name of the type', "get<SameThing[]>('/wp-json/wc/v3/things')"],
    [
      'a method of its own',
      'delete<ThingDeleted>(`/wp-json/wc/v3/things/${id}`)',
    ],
    ['no body', 'put<unknown>(`/wp-json/wc/v3/things/${id}`)'],
    ['strings', "get<string[]>('/wp-json/wc/v3/things/names')"],
    [
      'a batch',
      batch(
        'create?: Thing[]; delete?: ThingDeleted[]',
        'create?: Thing[]; delete?: number[]'
      ),
    ],
    [
      'a batch with the type of its parameter as the request',
      "post<{ create?: Thing[]; delete?: ThingDeleted[] }, typeof operations>('/wp-json/wc/v3/things/batch', operations)",
    ],
    [
      'one of the answers to a deletion, in a batch',
      batch('delete?: ThingDeleted[]', 'delete?: number[]', 'parts'),
    ],
    ['an endpoint outside WooCommerce', "get<Other>('/wp-json/typewoo/v1/x')"],
  ])('accepts the registered type: %s', (_, call) => {
    expect(check(call)).toEqual([]);
  });

  it.each([
    [
      'the type of another schema, even with the same fields',
      "get<Other[]>('/wp-json/wc/v3/things')",
      ['ThingService.run()', 'Other[]', 'ThingSchema'],
    ],
    [
      'a type without a schema',
      "get<Hand>('/wp-json/wc/v3/things')",
      ['ThingService.run()', 'Hand', 'ThingSchema'],
    ],
    [
      'no type',
      "get('/wp-json/wc/v3/things')",
      ['ThingService.run()', '(none)', 'ThingSchema'],
    ],
    [
      'a type where nothing is sent',
      'put<Thing>(`/wp-json/wc/v3/things/${id}`)',
      ['ThingService.run()', 'Thing', 'unknown'],
    ],
    [
      'one of the answers to a deletion, outside a batch',
      'delete<ThingDeleted>(`/wp-json/wc/v3/parts/${id}`)',
      ['ThingService.run()', 'ThingDeleted', 'NameSchema'],
    ],
    [
      'the items of a batch',
      batch(
        'create?: Other[]; delete?: ThingDeleted[]',
        'create?: Thing[]; delete?: number[]'
      ),
      ['ThingService.run() create', 'Other[]', 'ThingSchema'],
    ],
    [
      'the deleted items of a batch',
      batch(
        'create?: Thing[]; delete?: Thing[]',
        'create?: Thing[]; delete?: number[]'
      ),
      ['ThingService.run() delete', 'Thing[]', 'ThingDeletedSchema'],
    ],
    [
      'one item for the items of a batch',
      batch('create?: Thing', 'create?: Thing[]'),
      ['ThingService.run() create', 'Thing', 'a list of ThingSchema'],
    ],
    [
      'an operation of a batch that may not be in the answer',
      batch('create: Thing[]', 'create?: Thing[]'),
      ['ThingService.run() create', 'Thing[]', 'optional'],
    ],
    [
      'an operation of a batch without a type',
      batch('create?: Thing[]', 'create?: Thing[]; delete?: number[]'),
      ['ThingService.run() delete', '(none)', 'ThingDeletedSchema'],
    ],
    [
      'a batch without the type of its request',
      "post<{ create?: Thing[] }>('/wp-json/wc/v3/things/batch')",
      [
        'ThingService.run()',
        '(none)',
        'the operations it sends, as the second type',
      ],
    ],
  ])('reports %s', (_, call, expected) => {
    expect(check(call)).toEqual([expected]);
  });

  it('reports a URL it cannot read', () => {
    expect(check('get<Thing>(anything())')).toEqual([
      ['ThingService.run()', 'Thing', 'cannot read the URL `anything()`'],
    ]);
  });
});

describe('readTypeAliases', () => {
  it('refuses two types with one name: it could not tell which is meant', () => {
    const file = (name: string) => parse(name, 'export type Thing = string;');
    expect(() => readTypeAliases([file('a.ts'), file('b.ts')])).toThrow(
      /Thing.*a\.ts.*b\.ts/
    );
  });
});

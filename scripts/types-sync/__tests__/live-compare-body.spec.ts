import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  compareBody,
  compareResponse,
  declaredFields,
  // @ts-expect-error -- .mjs module without types
} from '../live/compare-body.mjs';

type Issue = { rule: string; path: string };
const issuesOf = (schema: z.ZodType, body: unknown) =>
  compareBody(schema, body).issues.map((i: Issue) => [i.rule, i.path]);

const Item = z.looseObject({ id: z.number(), name: z.string().optional() });

describe('compareBody', () => {
  it('accepts a body that matches and lists the fields it saw', () => {
    expect(compareBody(Item, { id: 1 })).toEqual({
      issues: [],
      seen: ['id'],
      open: [],
    });
  });

  it('reports a body the schema rejects, with the path', () => {
    const schema = z.looseObject({ items: z.array(Item) });
    expect(issuesOf(schema, { items: [{ id: '1' }] })).toEqual([
      ['mismatch', 'items[].id'],
    ]);
  });

  it('shows the start of an answer that is text instead of JSON', () => {
    const answer =
      '<p><strong>WordPress database error:</strong>\n[Unknown column]</p>{"id":1}';
    expect(compareBody(Item, answer).issues).toEqual([
      {
        rule: 'mismatch',
        path: '',
        message:
          'not JSON: WordPress database error: [Unknown column] {"id":1}',
      },
    ]);
  });

  it('compares each item of a list with the item schema', () => {
    expect(issuesOf(Item, [{ id: 1 }, { id: 2, extra: 1 }])).toEqual([
      ['undeclared', 'extra'],
    ]);
  });

  it.each([
    [
      'a list',
      z.looseObject({ a: z.array(Item) }),
      { a: [{ id: 1, x: 1 }] },
      'a[].x',
    ],
    [
      'a record',
      z.looseObject({ a: z.record(z.string(), Item) }),
      { a: { any: { id: 1, x: 1 } } },
      'a.*.x',
    ],
    [
      'a union',
      z.looseObject({ a: z.union([Item, z.string()]) }),
      { a: { id: 1, x: 1 } },
      'a.x',
    ],
    [
      'a nullable',
      z.looseObject({ a: Item.nullable() }),
      { a: { id: 1, x: 1 } },
      'a.x',
    ],
  ])('reports an undeclared field inside %s', (_, schema, body, path) => {
    expect(issuesOf(schema, body)).toEqual([['undeclared', path]]);
  });

  it('reports the same field once, however many items have it', () => {
    expect(
      issuesOf(Item, [
        { id: 1, x: 1 },
        { id: 2, x: 1 },
      ])
    ).toHaveLength(1);
  });

  it('does not look into free-form values, but lists the ones that had fields', () => {
    const schema = z.looseObject({
      a: z.unknown(),
      b: z.record(z.string(), z.unknown()),
      c: z.unknown(),
      d: z.looseObject({}),
    });
    expect(
      compareBody(schema, { a: { x: 1 }, b: { y: 1 }, c: 'text', d: { z: 1 } })
    ).toEqual({
      issues: [],
      seen: ['a', 'b', 'c', 'd'],
      open: ['a', 'b', 'd'],
    });
  });

  it('counts null as seen', () => {
    const schema = z.looseObject({ a: Item.nullable() });
    expect(compareBody(schema, { a: null }).seen).toEqual(['a']);
  });

  it('ignores the _links WordPress adds', () => {
    expect(issuesOf(Item, { id: 1, _links: { self: [] } })).toEqual([]);
  });

  it('follows a schema that contains itself', () => {
    const Tree: z.ZodType = z.looseObject({
      id: z.number(),
      get children() {
        return z.array(Tree).optional();
      },
    });
    expect(
      issuesOf(Tree, {
        id: 1,
        children: [{ id: 2, children: [{ id: 3, x: 1 }] }],
      })
    ).toEqual([['undeclared', 'children[].children[].x']]);
  });
});

describe('declaredFields', () => {
  it('lists every field with the path compareBody uses, and its versions', () => {
    const schema = z.looseObject({
      a: z.array(Item).optional(),
      b: z.record(z.string(), Item),
      c: z.string().meta({ since: '11.2' }),
    });
    expect(declaredFields(schema)).toEqual([
      { path: 'a' },
      { path: 'a[].id' },
      { path: 'a[].name' },
      { path: 'b' },
      { path: 'b.*.id' },
      { path: 'b.*.name' },
      { path: 'c', since: '11.2' },
    ]);
  });

  it('gives a field the versions of the field it is in', () => {
    const inner = z.looseObject({
      x: z.string(),
      y: z.string().meta({ since: '11.4' }),
    });
    const schema = z.looseObject({
      a: inner.meta({ since: '11.2', removedIn: '12.0' }),
      b: z.array(inner).meta({ since: '11.2' }),
    });
    expect(declaredFields(schema)).toEqual([
      { path: 'a', since: '11.2', removedIn: '12.0' },
      { path: 'a.x', since: '11.2', removedIn: '12.0' },
      { path: 'a.y', since: '11.4', removedIn: '12.0' },
      { path: 'b', since: '11.2' },
      { path: 'b[].x', since: '11.2' },
      { path: 'b[].y', since: '11.4' },
    ]);
  });
});

describe('compareResponse', () => {
  const entry = (route: string, zod: z.ZodType, extra = {}) => ({
    name: route.split('/').pop(),
    surface: route.startsWith('/wc/store') ? 'store' : 'admin',
    route,
    kind: 'response',
    zod,
    ...extra,
  });
  const Batch = z.looseObject({
    create: z.array(z.looseObject({})).optional(),
    delete: z.array(z.looseObject({})).optional(),
  });
  const REGISTRY = [
    entry('/wc/v3/tags', Item),
    entry('/wc/v3/tags/batch', Batch),
    entry('/wc/v3/settings', z.looseObject({ group: z.string() })),
    entry('/wc/v3/settings/(?P<group_id>[\\w-]+)', Item),
    entry('/wc/v3/settings/batch', Batch),
    entry('/wc/store/v1/cart', Item, {
      noBody: ['DELETE /wc/store/v1/cart'],
    }),
    entry('/wc/store/v1/cart/items', Item, {
      noBody: ['DELETE /wc/store/v1/cart/items/(?P<key>[\\w-]+)'],
    }),
    entry(
      '/wc/store/v1/batch',
      z.looseObject({
        responses: z.array(
          z.looseObject({ status: z.number(), body: z.unknown() })
        ),
      })
    ),
    { ...entry('/wc/v3/tags', z.looseObject({})), kind: 'request' },
  ];
  const run = (
    method: string,
    path: string,
    body: unknown,
    requestBody?: unknown
  ) =>
    compareResponse(
      { method, url: `/wp-json${path}`, status: 200, body, requestBody },
      REGISTRY
    ).map((r: { method: string; route: string; issues: Issue[] }) => [
      r.method,
      r.route,
      r.issues.map((i) => i.path),
    ]);

  it('compares with the response schema of the route', () => {
    expect(run('GET', '/wc/v3/tags', [{ id: 1, x: 1 }])).toEqual([
      ['GET', '/wc/v3/tags', ['x']],
    ]);
  });

  it('expects no body only on the route that `noBody` names', () => {
    expect(run('DELETE', '/wc/store/v1/cart/items', [])).toEqual([
      ['DELETE', '/wc/store/v1/cart/items', []],
    ]);
  });

  it('prefers the entry registered for the method', () => {
    const forDelete = entry(
      '/wc/v3/tags',
      z.looseObject({ gone: z.boolean() }),
      {
        method: 'DELETE',
      }
    );
    const [result] = compareResponse(
      { method: 'DELETE', url: '/wp-json/wc/v3/tags', body: { gone: true } },
      [...REGISTRY, forDelete]
    );
    expect(result.issues).toEqual([]);
  });

  it('returns nothing for a URL that is not registered', () => {
    expect(run('GET', '/typewoo/v1/auth/status', {})).toEqual([]);
  });

  it('compares the items of an admin batch with the parent route', () => {
    expect(
      run('POST', '/wc/v3/tags/batch', {
        create: [
          { id: 1, x: 1 },
          { id: 0, error: { code: 'failed' } },
        ],
        delete: [{ id: 2 }],
      })
    ).toEqual([
      ['POST', '/wc/v3/tags/batch', []],
      ['BATCH', '/wc/v3/tags', ['x']],
      ['BATCH', '/wc/v3/tags', []],
    ]);
  });

  it('compares deleted batch items with the DELETE entry of the item route', () => {
    const deleted = entry(
      '/wc/v3/tags/(?P<id>[\\d]+)',
      z.looseObject({ gone: z.boolean() }),
      { method: 'DELETE' }
    );
    const results = compareResponse(
      {
        method: 'POST',
        url: '/wp-json/wc/v3/tags/batch',
        body: { create: [{ id: 1 }], delete: [{ gone: true }] },
      },
      [...REGISTRY, deleted]
    );
    expect(
      results.map((r: { route: string; issues: Issue[] }) => [
        r.route,
        r.issues,
      ])
    ).toEqual([
      ['/wc/v3/tags/batch', []],
      ['/wc/v3/tags', []],
      ['/wc/v3/tags/(?P<id>[\\d]+)', []],
    ]);
  });

  it('compares the items of /settings/batch with a setting, not a group', () => {
    expect(
      run('POST', '/wc/v3/settings/batch', { create: [{ id: 1 }] })
    ).toContainEqual(['BATCH', '/wc/v3/settings/(?P<group_id>[\\w-]+)', []]);
  });

  it('compares each response of a store batch with its own request', () => {
    expect(
      run(
        'POST',
        '/wc/store/v1/batch',
        {
          responses: [
            { status: 200, body: { id: 1, x: 1 } },
            { status: 404, body: { code: 'not_found' } },
          ],
        },
        {
          requests: [
            { path: '/wc/store/v1/cart' },
            { path: '/wc/store/v1/cart', method: 'POST' },
          ],
        }
      )
    ).toEqual([
      ['POST', '/wc/store/v1/batch', []],
      ['BATCH', '/wc/store/v1/cart', ['x']],
    ]);
  });

  it.each([
    ['an empty body', '', []],
    ['null', null, []],
    ['a body', { id: 1 }, ['<body>']],
  ])('expects no body where the entry says so: %s', (_, body, paths) => {
    expect(run('DELETE', '/wc/store/v1/cart', body)).toEqual([
      ['DELETE', '/wc/store/v1/cart', paths],
    ]);
  });
});

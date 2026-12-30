import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import {
  readEndpoints,
  routesOfEndpoint,
  // @ts-expect-error -- .mjs module without types
} from '../live/service-endpoints.mjs';

/** Reads the endpoints of a service whose one method has this body. */
const read = (body: string) =>
  readEndpoints(
    ts.createSourceFile(
      'thing.service.ts',
      `export class ThingService extends BaseService {
        private readonly endpoint = 'wp-json/wc/v3/things';
        async run(id: number) { ${body} }
      }`,
      ts.ScriptTarget.Latest,
      true
    )
  ).map(
    (e: { member: string; method: string; path: string; error?: string }) => [
      e.member,
      e.method,
      e.path,
      e.error,
    ]
  );

describe('readEndpoints', () => {
  it.each([
    [
      'a constant',
      'const url = `/${this.endpoint}`; return this.http.get<T>(url);',
      'GET',
      '/wc/v3/things',
    ],
    [
      'a constant inside another',
      'const endpoint = `wp-json/wc/v3/things/${id}/parts`; const url = `/${endpoint}/${id}`; return this.http.get<T>(url);',
      'GET',
      '/wc/v3/things/{}/parts/{}',
    ],
    [
      'a trailing slash',
      'const url = `/${this.endpoint}/`; return this.http.get<T>(url);',
      'GET',
      '/wc/v3/things',
    ],
    [
      'a parameter',
      'const url = `/${this.endpoint}/${id}/run`; return this.http.post<T, U>(url);',
      'POST',
      '/wc/v3/things/{}/run',
    ],
    [
      'a query',
      'const url = `/${this.endpoint}/${id}?${query}`; return this.http.delete<T>(url);',
      'DELETE',
      '/wc/v3/things/{}',
    ],
    [
      'an optional query',
      "const url = `/${this.endpoint}/${id}${query ? `?${query}` : ''}`; return this.http.put<T>(url);",
      'PUT',
      '/wc/v3/things/{}',
    ],
    [
      'a query in a variable',
      "const query = id ? `?id=${id}` : ''; const url = `/${this.endpoint}/${id}${query}`; return this.http.get<T>(url);",
      'GET',
      '/wc/v3/things/{}',
    ],
    [
      'an inline URL',
      'return this.http.get<T>(`/${this.endpoint}/all`);',
      'GET',
      '/wc/v3/things/all',
    ],
  ])('reads %s', (_, body, method, path) => {
    expect(read(body)).toEqual([['run', method, path, undefined]]);
  });

  it.each([
    ['T[]', true],
    ['T', false],
  ])('knows whether %s is a list', (type, list) => {
    const source = ts.createSourceFile(
      'thing.service.ts',
      `this.http.get<${type}>('/wp-json/wc/v3/things')`,
      ts.ScriptTarget.Latest,
      true
    );
    expect(readEndpoints(source)[0].list).toBe(list);
  });

  it('names the class method around a nested request function', () => {
    const body =
      'const request = async () => { const url = `/${this.endpoint}`; return this.http.get<T>(url); };';
    expect(read(body)).toEqual([['run', 'GET', '/wc/v3/things', undefined]]);
  });

  it.each([
    ['an unknown start', 'return this.http.get<T>(`/${base()}/batch`);'],
    [
      'something other than a query after a segment',
      'return this.http.get<T>(`/${this.endpoint}/${id}${base()}`);',
    ],
    [
      'a suffix that is not always a query',
      "return this.http.get<T>(`/${this.endpoint}/${id}${base() ? '?a' : '/b'}`);",
    ],
    [
      'a variable that can change',
      "let url = '/wp-json/wc/v3/things'; url += base(); return this.http.get<T>(url);",
    ],
    ['nothing before a value', 'return this.http.get<T>(`${base()}/batch`);'],
  ])('says so when a URL has %s', (_, body) => {
    expect(read(body)).toEqual([
      ['run', 'GET', null, expect.stringMatching(/base\(\)|`url`/)],
    ]);
  });

  it('says so when it cannot read a URL', () => {
    expect(read('return this.http.get<T>(buildUrl(id));')).toEqual([
      ['run', 'GET', null, expect.stringContaining('buildUrl(id)')],
    ]);
  });
});

describe('routesOfEndpoint', () => {
  const ROUTES = [
    '/wc/v3/settings/(?P<group_id>[\\w-]+)',
    '/wc/v3/settings/batch',
    '/wc/v3/products/(?P<id>[\\d]+)',
    '/wc/v3/products/(?P<slug>[\\S]+)',
  ];

  it('matches a literal segment before a parameter', () => {
    expect(routesOfEndpoint('/wc/v3/settings/batch', ROUTES)).toEqual([
      ROUTES[1],
    ]);
  });

  it('does not take a parameter for a literal segment', () => {
    expect(routesOfEndpoint('/wc/v3/settings/{}', ROUTES)).toEqual([ROUTES[0]]);
  });

  it('returns every route a parameter can mean', () => {
    expect(routesOfEndpoint('/wc/v3/products/{}', ROUTES)).toEqual([
      ROUTES[2],
      ROUTES[3],
    ]);
  });
});

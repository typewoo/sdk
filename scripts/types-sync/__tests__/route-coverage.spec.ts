/**
 * Route-coverage tests. The complement to registry.spec.ts: that file enforces
 * SDK→upstream mapping, this one enforces upstream→SDK coverage.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// @ts-expect-error -- .mjs module without types
import {
  loadRouteAllowlist,
  loadParamAllowlist,
  computeParamCoverage,
  computeResponseCoverage,
  computeRouteCoverage,
} from '../route-coverage.mjs';

let tmp: string;
let allowlistPath: string;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'route-coverage-'));
  allowlistPath = join(tmp, 'route-allowlist.json');
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

function writeAllowlist(content: unknown) {
  writeFileSync(allowlistPath, JSON.stringify(content), 'utf8');
}

describe('loadRouteAllowlist', () => {
  it('returns an empty set when the file is missing', () => {
    const set = loadRouteAllowlist(join(tmp, 'does-not-exist.json'));
    expect(set.size).toBe(0);
  });

  it('loads valid entries into a surface|route key set', () => {
    writeAllowlist({
      entries: [
        {
          surface: 'admin',
          route: '/wc/v3/system_status',
          reason: 'Diagnostics surface',
          addedAt: '2026-05-02',
        },
        {
          surface: 'store',
          route: '/wc/store/v1/cart',
          reason: 'Pending registry population',
          addedAt: '2026-05-02',
        },
      ],
    });
    const set = loadRouteAllowlist(allowlistPath);
    expect(set.has('admin|/wc/v3/system_status')).toBe(true);
    expect(set.has('store|/wc/store/v1/cart')).toBe(true);
    expect(set.size).toBe(2);
  });

  it('throws when an entry is missing its reason', () => {
    writeAllowlist({
      entries: [
        {
          surface: 'admin',
          route: '/wc/v3/foo',
          reason: '',
          addedAt: '2026-05-02',
        },
      ],
    });
    expect(() => loadRouteAllowlist(allowlistPath)).toThrow(/reason/);
  });

  it('throws when an entry is missing addedAt', () => {
    writeAllowlist({
      entries: [
        {
          surface: 'admin',
          route: '/wc/v3/foo',
          reason: 'because',
        },
      ],
    });
    expect(() => loadRouteAllowlist(allowlistPath)).toThrow(/addedAt/);
  });

  it('throws when entries is not an array', () => {
    writeAllowlist({ entries: 'not-an-array' });
    expect(() => loadRouteAllowlist(allowlistPath)).toThrow(/array/);
  });
});

describe('computeRouteCoverage', () => {
  const snapshot = {
    surfaces: {
      admin: {
        '/wc/v3/coupons': {},
        '/wc/v3/system_status': {},
        '/wc/v3/orders': {},
      },
      store: {
        '/wc/store/v1/cart': {},
      },
    },
  };

  it('flags every unmapped, non-allowlisted route as error', () => {
    const registry = [
      { surface: 'admin', route: '/wc/v3/coupons' },
      { surface: 'admin', route: '/wc/v3/orders' },
    ];
    const drifts = computeRouteCoverage(snapshot, registry, new Set());

    expect(drifts).toHaveLength(2);
    const keys = drifts.map((d) => `${d.surface}|${d.route}`).sort();
    expect(keys).toEqual([
      'admin|/wc/v3/system_status',
      'store|/wc/store/v1/cart',
    ]);
    for (const d of drifts) {
      expect(d.severity).toBe('error');
      expect(d.driftKind).toBe('route-missing-sdk');
      expect(d.kind).toBe('coverage');
      expect(d.field).toBe('<route>');
    }
  });

  it('skips routes that are allowlisted', () => {
    const registry = [
      { surface: 'admin', route: '/wc/v3/coupons' },
      { surface: 'admin', route: '/wc/v3/orders' },
    ];
    const allowlist = new Set([
      'admin|/wc/v3/system_status',
      'store|/wc/store/v1/cart',
    ]);
    const drifts = computeRouteCoverage(snapshot, registry, allowlist);
    expect(drifts).toHaveLength(0);
  });

  it('returns no drifts when every route is mapped', () => {
    const registry = [
      { surface: 'admin', route: '/wc/v3/coupons' },
      { surface: 'admin', route: '/wc/v3/orders' },
      { surface: 'admin', route: '/wc/v3/system_status' },
      { surface: 'store', route: '/wc/store/v1/cart' },
    ];
    const drifts = computeRouteCoverage(snapshot, registry, new Set());
    expect(drifts).toHaveLength(0);
  });

  it('warns about allowlist entries that match no upstream route', () => {
    const registry = [
      { surface: 'admin', route: '/wc/v3/coupons' },
      { surface: 'admin', route: '/wc/v3/orders' },
      { surface: 'store', route: '/wc/store/v1/cart' },
    ];
    // A lost backslash: the real route is (?P<id>[\d]+).
    const allowlist = new Set([
      'admin|/wc/v3/system_status',
      'admin|/wc/v3/products/(?P<id>[d]+)/related',
    ]);
    const drifts = computeRouteCoverage(snapshot, registry, allowlist);
    expect(drifts).toEqual([
      expect.objectContaining({
        driftKind: 'allowlist-stale',
        severity: 'warn',
        route: '/wc/v3/products/(?P<id>[d]+)/related',
      }),
    ]);
  });

  it('handles a snapshot with no surfaces gracefully', () => {
    const drifts = computeRouteCoverage({}, [], new Set());
    expect(drifts).toEqual([]);
  });
});

describe('loadParamAllowlist', () => {
  const entry = {
    surface: 'store',
    route: '/wc/store/v1/cart/apply-coupon',
    kind: 'request',
    fields: ['code'],
    reason: 'Sent from an argument',
    addedAt: '2026-12-19',
  };

  it('returns an empty map when the file or section is missing', () => {
    expect(loadParamAllowlist(join(tmp, 'nope.json')).size).toBe(0);
    writeAllowlist({ entries: [] });
    expect(loadParamAllowlist(allowlistPath).size).toBe(0);
  });

  it('loads the fields per surface, route and kind', () => {
    writeAllowlist({ entries: [], params: [entry] });
    expect(loadParamAllowlist(allowlistPath)).toEqual(
      new Map([
        ['store|/wc/store/v1/cart/apply-coupon|request', new Set(['code'])],
      ])
    );
  });

  it.each([
    ['reason', { reason: ' ' }],
    ['addedAt', { addedAt: undefined }],
    ['kind', { kind: 'response' }],
    ['fields', { fields: [] }],
  ])('throws when %s is invalid', (name, change) => {
    writeAllowlist({ entries: [], params: [{ ...entry, ...change }] });
    expect(() => loadParamAllowlist(allowlistPath)).toThrow(new RegExp(name));
  });
});

describe('computeParamCoverage', () => {
  const NOTES = '/wc/v3/orders/(?P<order_id>[\\d]+)/notes';
  const param = (type: string) => ({ type, description: 'x' });
  const snapshot = {
    surfaces: {
      admin: {
        [NOTES]: {
          query: {
            GET: {
              fields: {
                context: param('string'),
                order_id: param('integer'),
                page: param('integer'),
                type: param('string'),
              },
            },
          },
          request: {
            POST: {
              fields: { note: param('object'), 'note.text': param('string') },
            },
          },
        },
        '/wc/v3/orders/batch': {
          request: { POST: { fields: { status: param('string') } } },
        },
      },
    },
  };
  const notes = (kind: string) => ({ surface: 'admin', route: NOTES, kind });
  const found = (registry: unknown[], allowlist = new Map()) =>
    computeParamCoverage(snapshot, registry, allowlist).map(
      (d: {
        kind: string;
        field: string;
        driftKind: string;
        severity: string;
      }) => [d.severity, d.driftKind, d.kind, d.field].join(' ')
    );

  it('reports params of a route that only has a response schema', () => {
    expect(found([notes('response')])).toEqual([
      'error param-missing-sdk query page',
      'error param-missing-sdk query type',
      'error param-missing-sdk request note',
    ]);
  });

  it('leaves kinds with a registered schema to the field diff', () => {
    expect(
      found([notes('response'), notes('query'), notes('request')])
    ).toEqual([]);
  });

  it('still reports a param added next to allowlisted ones', () => {
    const allowlist = new Map([[`admin|${NOTES}|query`, new Set(['type'])]]);
    expect(found([notes('response'), notes('request')], allowlist)).toEqual([
      'error param-missing-sdk query page',
    ]);
  });

  it('warns about allowlisted params that hide nothing', () => {
    const allowlist = new Map([
      [`admin|${NOTES}|query`, new Set(['page', 'type', 'removed'])],
      [`admin|${NOTES}|request`, new Set(['note'])],
    ]);
    expect(found([notes('response'), notes('request')], allowlist)).toEqual([
      'warn allowlist-stale query removed',
      'warn allowlist-stale request note',
    ]);
  });

  it('skips batch bodies and routes with no schema at all', () => {
    expect(
      found([
        { surface: 'admin', route: '/wc/v3/orders/batch', kind: 'response' },
      ])
    ).toEqual([]);
    expect(found([])).toEqual([]);
  });
});

describe('computeResponseCoverage', () => {
  const ORDER = '/wc/v3/orders/(?P<id>[\\d]+)';
  const snapshot = { surfaces: { admin: { [ORDER]: {} } } };

  it('reports a route that only has a schema for its request', () => {
    const drifts = computeResponseCoverage(snapshot, [
      { surface: 'admin', route: ORDER, kind: 'request' },
      { surface: 'admin', route: ORDER, kind: 'query' },
    ]);
    expect(drifts).toEqual([
      {
        surface: 'admin',
        route: ORDER,
        kind: 'response',
        field: '<endpoint>',
        driftKind: 'response-missing-sdk',
        severity: 'error',
        sdk: null,
        upstream: null,
      },
    ]);
  });

  it('accepts a route with a response schema', () => {
    const drifts = computeResponseCoverage(snapshot, [
      { surface: 'admin', route: ORDER, kind: 'request' },
      { surface: 'admin', route: ORDER, kind: 'response' },
    ]);
    expect(drifts).toEqual([]);
  });

  it('leaves routes WC no longer has to the field diff', () => {
    const drifts = computeResponseCoverage(snapshot, [
      { surface: 'admin', route: '/wc/v3/gone', kind: 'request' },
    ]);
    expect(drifts).toEqual([]);
  });
});

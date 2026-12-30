import { describe, expect, it } from 'vitest';
import { z } from 'zod';

// @ts-expect-error -- .mjs module without types
import { diffEntryAgainstSnapshot } from '../diff-entry.mjs';

const STRING = { type: 'string', nullable: false, optional: false };

/** Diffs a `{ id: string }` response at /r against what WC publishes there. */
function diff(ack: object, response: object | null | undefined) {
  const entry = {
    name: 'ThingSchema',
    zod: z.looseObject({ id: z.string() }),
    surface: 'store',
    route: '/r',
    kind: 'response',
    ...ack,
  };
  const routes = response === undefined ? {} : { '/r': { response } };
  const drifts = diffEntryAgainstSnapshot(
    entry,
    { surfaces: { store: routes } },
    { checkDescriptions: false }
  );
  return drifts.map(
    (d: {
      driftKind: string;
      severity: string;
      field: string;
      provenance?: { schemaBug?: string };
    }) => [d.driftKind, d.severity, d.field, d.provenance?.schemaBug]
  );
}

const EMPTY = { fields: {} };
const NO_SCHEMA = { noUpstreamSchema: 'not published' };
const WRONG_SCHEMA = { wrongUpstreamSchema: 'describes the request' };

describe('diffEntryAgainstSnapshot', () => {
  it('compares with an empty published schema when nothing is acknowledged', () => {
    expect(diff({}, EMPTY)).toEqual([
      ['extra-in-sdk', 'error', 'id', undefined],
    ]);
  });

  describe('noUpstreamSchema', () => {
    it.each([
      ['no schema', null],
      ['an empty schema', EMPTY],
    ])('is shown as info when WC publishes %s', (_, response) => {
      expect(diff(NO_SCHEMA, response)).toEqual([
        ['endpoint-missing-upstream', 'info', '<endpoint>', 'not published'],
      ]);
    });

    it('is stale, and compares, once WC publishes a schema', () => {
      expect(diff(NO_SCHEMA, { fields: { other: STRING } })).toEqual([
        ['ack-stale', 'warn', '<endpoint>', undefined],
        ['extra-in-sdk', 'error', 'id', undefined],
        ['missing-in-sdk', 'error', 'other', undefined],
      ]);
    });
  });

  describe('wrongUpstreamSchema', () => {
    it('is shown as one info row while the published schema differs', () => {
      expect(diff(WRONG_SCHEMA, { fields: { other: STRING } })).toEqual([
        [
          'endpoint-wrong-upstream',
          'info',
          '<endpoint>',
          'describes the request',
        ],
      ]);
    });

    it('is stale once the published schema matches', () => {
      expect(diff(WRONG_SCHEMA, { fields: { id: STRING } })).toEqual([
        ['ack-stale', 'warn', '<endpoint>', undefined],
      ]);
    });
  });

  it.each([NO_SCHEMA, WRONG_SCHEMA])(
    'still reports a route WC no longer has (%o)',
    (ack) => {
      expect(diff(ack, undefined)).toEqual([
        ['route-missing-upstream', 'error', '<route>', undefined],
      ]);
    }
  );
});

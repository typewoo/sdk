import { describe, expect, it } from 'vitest';

// @ts-expect-error -- .mjs module without types
import { parseLiveExemptions } from '../live/exemptions.mjs';
// @ts-expect-error -- .mjs module without types
import { createRecording } from '../live/recording.mjs';

const result = (extra = {}) => ({
  method: 'GET',
  surface: 'store',
  route: '/wc/store/v1/cart',
  schema: 'CartResponseSchema',
  list: false,
  issues: [],
  seen: ['items'],
  open: [],
  ...extra,
});
const undeclared = {
  rule: 'undeclared',
  path: 'extra',
  message: 'WooCommerce sends it, we do not declare it',
};
const NONE = parseLiveExemptions({});

describe('createRecording', () => {
  it('merges what repeated calls saw', () => {
    const recording = createRecording(NONE);
    recording.add([result()], {});
    recording.add([result({ seen: ['fees'], open: ['extensions'] })], {});
    expect(recording.toJSON()).toEqual({
      wcVersion: null,
      calls: [
        {
          method: 'GET',
          route: '/wc/store/v1/cart',
          list: false,
          empty: false,
        },
      ],
      fields: {
        CartResponseSchema: {
          seen: ['fees', 'items'],
          open: ['extensions'],
          exempted: [],
        },
      },
    });
  });

  it('writes down when a list was empty', () => {
    const recording = createRecording(NONE);
    const isEmpty = (body: unknown[]) => {
      recording.add([result({ list: true })], body);
      return recording.toJSON().calls[0].empty;
    };
    expect(isEmpty([])).toBe(true);
    expect(isEmpty([{}])).toBe(false);
    expect(isEmpty([])).toBe(false);
  });

  it('does not count a batch item as a call', () => {
    const recording = createRecording(NONE);
    recording.add([result({ method: 'BATCH' })], {});
    expect(recording.toJSON().calls).toEqual([]);
    expect(recording.toJSON().fields.CartResponseSchema.seen).toEqual([
      'items',
    ]);
  });

  it('returns each finding once', () => {
    const recording = createRecording(NONE);
    const findings = recording.add([result({ issues: [undeclared] })], {});
    expect(findings).toEqual([
      'GET /wc/store/v1/cart (CartResponseSchema) extra: WooCommerce sends it, we do not declare it',
    ]);
    expect(recording.add([result({ issues: [undeclared] })], {})).toEqual([]);
  });

  it('lets an exempted undeclared field through, and says it was used', () => {
    const recording = createRecording(
      parseLiveExemptions({
        undeclared: [
          {
            schema: 'CartResponseSchema',
            field: 'extra',
            reason: 'internal',
            addedAt: '2026-12-30',
          },
        ],
        unseen: [],
        uncalled: [],
      })
    );
    expect(recording.add([result({ issues: [undeclared] })], {})).toEqual([]);
    expect(recording.toJSON().fields.CartResponseSchema.exempted).toEqual([
      'extra',
    ]);
  });

  it('never exempts a body the schema rejects', () => {
    const recording = createRecording(NONE);
    const issue = {
      rule: 'mismatch',
      path: 'items',
      message: 'expected array',
    };
    expect(recording.add([result({ issues: [issue] })], {})).toHaveLength(1);
  });

  it('takes the WooCommerce version from the system status', () => {
    const recording = createRecording(NONE);
    recording.add([result({ route: '/wc/v3/system_status' })], {
      environment: { version: '11.4.2' },
    });
    expect(recording.toJSON().wcVersion).toBe('11.4.2');
  });
});

describe('parseLiveExemptions', () => {
  const entry = {
    schema: 'CartResponseSchema',
    field: 'extra',
    reason: 'internal',
    addedAt: '2026-12-30',
  };
  const parse = (extra: object) =>
    parseLiveExemptions({ undeclared: [], unseen: [], uncalled: [], ...extra });

  it.each(['schema', 'field', 'reason', 'addedAt'])(
    'rejects an entry without `%s`',
    (key) => {
      expect(() => parse({ unseen: [{ ...entry, [key]: '' }] })).toThrow(key);
    }
  );

  it('rejects an uncalled entry without a route', () => {
    expect(() =>
      parse({ uncalled: [{ method: 'GET', reason: 'x', addedAt: 'y' }] })
    ).toThrow('route');
  });

  it('rejects a section it does not know', () => {
    expect(() => parse({ unsen: [] })).toThrow('unsen');
  });
});

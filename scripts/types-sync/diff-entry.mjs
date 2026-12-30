/**
 * Compares one registry entry with the schema WooCommerce publishes for its
 * route in one snapshot.
 */

import { diffPair } from './diff.mjs';
import { introspectZodSchema } from './introspect-zod.mjs';

/**
 * The snapshot's schema for a registry entry, or null if WC publishes none.
 * With `noUpstreamSchema`, an empty schema counts as none.
 */
export function upstreamSchemaFor(entry, snapshot) {
  const upstream = findUpstreamSchema(entry, snapshot);
  const isEmpty = Object.keys(upstream?.fields ?? {}).length === 0;
  return entry.noUpstreamSchema && isEmpty ? null : upstream;
}

function findUpstreamSchema(entry, snapshot) {
  const upstreamRoute = snapshot.surfaces?.[entry.surface]?.[entry.route];
  if (!upstreamRoute) return null;
  if (entry.kind === 'response') return upstreamRoute.response ?? null;
  if (entry.kind === 'query') {
    return upstreamRoute.query?.[entry.method ?? 'GET'] ?? null;
  }
  if (entry.kind !== 'request') return null;
  // Explicit method — look up only that method; no fallback so we don't
  // silently compare a POST schema against a PUT/PATCH schema.
  if (entry.method) return upstreamRoute.request?.[entry.method] ?? null;
  // No method specified — try POST, then PUT, then PATCH.
  return (
    upstreamRoute.request?.POST ??
    upstreamRoute.request?.PUT ??
    upstreamRoute.request?.PATCH ??
    null
  );
}

/**
 * Diff one registry entry against one snapshot. Returns the drift records.
 * Pure function — does not mutate inputs. Used by both single-version and
 * multi-version paths so the per-entry resolution logic stays in one place.
 */
export function diffEntryAgainstSnapshot(entry, snapshot, options) {
  const { surface, route, kind } = entry;
  const record = (field, driftKind, severity, extra) => ({
    surface,
    route,
    kind,
    field,
    driftKind,
    severity,
    sdk: { name: entry.name },
    upstream: null,
    ...extra,
  });
  const staleAck = (name, why) =>
    record('<endpoint>', 'ack-stale', 'warn', { sdk: { [name]: why } });

  if (!snapshot.surfaces?.[surface]?.[route]) {
    return [record('<route>', 'route-missing-upstream', 'error')];
  }

  const upstream = upstreamSchemaFor(entry, snapshot);

  // A registry entry can acknowledge that WC publishes no schema for this
  // endpoint (e.g. the Store API batch response). Without that, a missing
  // schema usually means the route, kind or method in the registry is wrong,
  // and an empty one is compared like any other.
  const unpublished = entry.noUpstreamSchema;
  if (!upstream) {
    return [
      record(
        '<endpoint>',
        'endpoint-missing-upstream',
        unpublished ? 'info' : 'warn',
        {
          sdk: { name: entry.name, method: entry.method ?? null },
          ...(unpublished && {
            provenance: { acked: true, schemaBug: unpublished },
          }),
        }
      ),
    ];
  }

  let sdk;
  try {
    sdk = introspectZodSchema(entry.zod, kind);
  } catch (err) {
    return [
      record('<introspection>', 'zod-introspection-failed', 'error', {
        sdk: { name: entry.name, error: String(err?.message ?? err) },
      }),
    ];
  }

  const drifts = diffPair({ sdk, upstream, surface, route, kind, options });

  // The published schema describes something else than the response, so its
  // fields say nothing about ours: one row instead of one per field.
  const wrong = entry.wrongUpstreamSchema;
  if (wrong) {
    return drifts.some((d) => d.severity === 'error')
      ? [
          record('<endpoint>', 'endpoint-wrong-upstream', 'info', {
            provenance: { acked: true, schemaBug: wrong },
          }),
        ]
      : [staleAck('wrongUpstreamSchema', wrong), ...drifts];
  }

  return unpublished
    ? [staleAck('noUpstreamSchema', unpublished), ...drifts]
    : drifts;
}

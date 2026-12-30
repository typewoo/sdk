/**
 * Checks the WooCommerce versions that SDK fields declare through
 * `.meta({ since, removedIn })` against the snapshots in the support window.
 *
 * One rule covers every case: a field must be present in exactly the versions
 * where `since <= version < removedIn`. A missing `since` means "always been
 * there" and a missing `removedIn` means "still there", so a field that comes
 * or goes within the window without saying so is reported too.
 */

import { findSchemaBug } from './reconcile.mjs';

const VERSION_RE = /^\d+\.\d+(\.\d+)?$/;

/** Numeric compare; missing parts count as 0, so '11.2' equals '11.2.0'. */
export function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Prefix shared by a nested field and its siblings, e.g. `items[].`. */
function siblingPrefix(path) {
  return path.slice(0, path.lastIndexOf('.') + 1);
}

/**
 * @param {object} input
 * @param {{ surface: string, route: string, kind: string }} input.entry
 * @param {Record<string, { since?: string, removedIn?: string }>} input.sdkFields
 * @param {Map<string, { fields: Record<string, object> } | null>} input.upstreamByVersion
 *   WooCommerce schema per version; null where the endpoint doesn't exist.
 * @returns {object[]} drift records
 */
export function checkFieldVersions({ entry, sdkFields, upstreamByVersion }) {
  const drifts = [];
  const versions = [...upstreamByVersion.keys()]
    .filter((v) => upstreamByVersion.get(v)?.fields)
    .sort(compareVersions);

  for (const [path, { since, removedIn }] of Object.entries(sdkFields)) {
    const declared = since !== undefined || removedIn !== undefined;
    const report = (extra) => {
      const drift = {
        surface: entry.surface,
        route: entry.route,
        kind: entry.kind,
        field: path,
        // A wrong version misleads SDK users, so it fails the check. A
        // missing one is only incomplete.
        driftKind: declared ? 'version-mismatch' : 'version-undeclared',
        severity: declared ? 'error' : 'warn',
        sdk: { since: since ?? null, removedIn: removedIn ?? null },
        ...extra,
      };
      const schemaBug = findSchemaBug(entry, drift);
      if (schemaBug) {
        drift.severity = 'info';
        drift.provenance = { acked: true, schemaBug: schemaBug.reason };
      }
      drifts.push(drift);
    };

    if ([since, removedIn].some((v) => v !== undefined && !isVersion(v))) {
      report({ upstream: { error: 'not a version like "11.2"' } });
      continue;
    }

    // Skip versions that don't describe this field's siblings: the parent is
    // missing there (and carries the version itself) or has no details.
    const prefix = siblingPrefix(path);
    const comparable = versions.filter(
      (v) =>
        !prefix ||
        Object.keys(upstreamByVersion.get(v).fields).some((p) =>
          p.startsWith(prefix)
        )
    );
    const isPresent = (v) => path in upstreamByVersion.get(v).fields;
    const present = comparable.filter(isPresent);
    // Never published by WooCommerce: `extra-in-sdk` covers that.
    if (present.length === 0) continue;

    const isExpected = (v) =>
      (since === undefined || compareVersions(v, since) >= 0) &&
      (removedIn === undefined || compareVersions(v, removedIn) < 0);
    if (comparable.every((v) => isPresent(v) === isExpected(v))) continue;

    const absent = comparable.filter((v) => !isPresent(v));
    report({ upstream: { presentIn: present, absentIn: absent } });
  }

  return drifts;
}

function isVersion(v) {
  return typeof v === 'string' && VERSION_RE.test(v);
}

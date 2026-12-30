/**
 * Cross-version reconciliation. Takes per-version drift records (one diff
 * per supported WC version) and produces a single, support-window-aware
 * drift list.
 *
 * Core idea: WC's `latest` version is the comparison anchor. Older versions
 * in the window provide back-compat cover — a field that's `extra-in-sdk`
 * against latest but still present in some older version is downgraded from
 * `error` to `info` because removing it would break older clients.
 *
 * The single-version path (window size 1) short-circuits this whole module
 * and returns the latest-only drifts unchanged. See `cli.mjs runCheck`.
 */

/**
 * @typedef {Object} DriftRecord
 * @property {string} surface
 * @property {string} route
 * @property {string} kind        // 'response' | 'request' | 'query'
 * @property {string} field
 * @property {string} driftKind
 * @property {'error'|'warn'|'info'} severity
 * @property {*} sdk
 * @property {*} upstream
 * @property {Object} [provenance]
 */

/**
 * @typedef {Object} ReconcileInput
 * @property {Map<string, DriftRecord[]>} perVersionDrifts   // version → drifts vs that version
 * @property {{ versions: string[], latest: string }} window
 * @property {{ deprecated?: { fields: string[], sinceVersion?: string, note?: string } }} [registryEntry]
 */

/**
 * @param {ReconcileInput} input
 * @returns {DriftRecord[]}
 */
export function reconcileAcrossVersions({
  perVersionDrifts,
  window,
  registryEntry,
}) {
  const latest = window.latest;
  const olderVersions = window.versions.filter((v) => v !== latest);
  const latestDrifts = perVersionDrifts.get(latest) ?? [];
  const out = [];

  // Build a quick lookup: for each (kind, field) which drift kinds fired in
  // each older version. A field can drift in several ways at once (e.g. an
  // enum and a description), so keep every kind, not just the last one.
  /** @type {Map<string, Map<string, Set<string>>>} */
  const fieldStatusByVersion = new Map();
  for (const v of olderVersions) {
    const map = new Map();
    for (const d of perVersionDrifts.get(v) ?? []) {
      const key = `${d.kind}|${d.field}`;
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(d.driftKind);
    }
    fieldStatusByVersion.set(v, map);
  }
  /** Did `driftKind` fire for `key` in older version `v`? */
  const firedIn = (v, key, driftKind) =>
    fieldStatusByVersion.get(v)?.get(key)?.has(driftKind) ?? false;
  /**
   * Did older version `v` publish anything to compare with? Without a route or
   * a schema it reports no field drift, which says nothing about the fields.
   */
  const isComparable = (v, kind) =>
    !firedIn(v, `${kind}|<route>`, 'route-missing-upstream') &&
    !firedIn(v, `${kind}|<endpoint>`, 'endpoint-missing-upstream');

  const deprecatedFields = new Set(registryEntry?.deprecated?.fields ?? []);

  const hasOlderVersions = olderVersions.length > 0;

  for (const d of latestDrifts) {
    const key = `${d.kind}|${d.field}`;
    const reconciled = { ...d };

    if (hasOlderVersions && d.driftKind === 'extra-in-sdk') {
      // The field is in our SDK but not in latest WC. Check older versions:
      // if any of them does NOT report extra-in-sdk for the same key, that
      // version still has the field — we're covering a legitimate older
      // client.
      const stillIn = olderVersions.filter(
        (v) => isComparable(v, d.kind) && !firedIn(v, key, 'extra-in-sdk')
      );
      if (stillIn.length > 0) {
        reconciled.severity = 'info';
        reconciled.driftKind = 'removed-in-window';
        reconciled.provenance = {
          ...(reconciled.provenance ?? {}),
          lastSeenIn: pickLatestSemver(stillIn),
          stillSupportedIn: stillIn,
        };
      } else {
        reconciled.provenance = {
          ...(reconciled.provenance ?? {}),
          safeToRemove: true,
        };
      }
    }

    if (hasOlderVersions && d.driftKind === 'missing-in-sdk') {
      // Annotate with the oldest version that already had this field, so
      // the team knows when to mark it `@since` in the SDK.
      const presentSince = olderVersions
        .filter((v) => {
          return firedIn(v, key, 'missing-in-sdk');
        })
        .sort(semverCompare);
      reconciled.provenance = {
        ...(reconciled.provenance ?? {}),
        addedIn: presentSince.length > 0 ? presentSince[0] : latest,
      };
    }

    if (
      hasOlderVersions &&
      (d.driftKind === 'type-mismatch' || d.driftKind === 'enum-drift')
    ) {
      // If the SDK matches an older window version's type/enum, the SDK is
      // stale rather than wrong — downgrade to warn with provenance.
      const matchedIn = olderVersions.find((v) => {
        // The same kind of drift didn't fire against this version, so the
        // SDK matches it (other drift, e.g. a description, doesn't count).
        return isComparable(v, d.kind) && !firedIn(v, key, d.driftKind);
      });
      if (matchedIn) {
        reconciled.severity = 'warn';
        reconciled.provenance = {
          ...(reconciled.provenance ?? {}),
          matchedIn,
        };
      }
    }

    // Honour deprecation acks regardless of window size — if this field is
    // on the deprecated list of its registry entry, downgrade to info with
    // `acked: true`. Works even in single-version mode so the SDK can ack a
    // field for reasons unrelated to the window (legacy client policy etc.).
    if (deprecatedFields.has(d.field)) {
      reconciled.severity = 'info';
      reconciled.provenance = {
        ...(reconciled.provenance ?? {}),
        acked: true,
        deprecatedSince: registryEntry?.deprecated?.sinceVersion,
        deprecationNote: registryEntry?.deprecated?.note,
      };
    }

    // Honour known-nullable acks. Fields listed in `knownNullable` on the
    // registry entry are intentionally more permissive than WC's formal schema
    // — the live API returns null for these fields when unset, even though the
    // WC JSON Schema declares nullable:false. Downgrade to info so the gate
    // stays clean without losing traceability.
    const knownNullableFields = new Set(registryEntry?.knownNullable ?? []);
    if (
      d.driftKind === 'nullable-mismatch' &&
      d.sdk?.nullable === true &&
      knownNullableFields.has(d.field)
    ) {
      reconciled.severity = 'info';
      reconciled.provenance = {
        ...(reconciled.provenance ?? {}),
        acked: true,
        knownNullable: true,
      };
    }

    // Honour open-enum acks. WC derives some enums from site configuration
    // (e.g. `payment_method` lists only the gateways enabled on the captured
    // store), so the SDK types them as plain strings. Only downgrade when the
    // SDK declares no enum — a narrower SDK enum is still real drift.
    const openEnumFields = new Set(registryEntry?.openEnums ?? []);
    if (
      d.driftKind === 'enum-drift' &&
      !d.sdk?.enum &&
      openEnumFields.has(d.field)
    ) {
      reconciled.severity = 'info';
      reconciled.provenance = {
        ...(reconciled.provenance ?? {}),
        acked: true,
        openEnum: true,
      };
    }

    // Honour known upstream schema bugs: fields where WC's published type is
    // wrong and the SDK follows what the live API actually sends. Each entry
    // carries a reason that's shown in the report.
    const schemaBug = findSchemaBug(registryEntry, d);
    if (schemaBug) {
      reconciled.severity = 'info';
      reconciled.provenance = {
        ...(reconciled.provenance ?? {}),
        acked: true,
        schemaBug: schemaBug.reason,
      };
    }

    // Honour undocumented-field acks: fields the live API accepts or returns
    // but WC's OPTIONS schema omits (e.g. checkout `payment_data`). Nested
    // paths under an acked field are covered too.
    const undocumented = registryEntry?.undocumented ?? [];
    if (
      d.driftKind === 'extra-in-sdk' &&
      undocumented.some((f) => d.field === f || d.field.startsWith(`${f}.`))
    ) {
      reconciled.severity = 'info';
      reconciled.provenance = {
        ...(reconciled.provenance ?? {}),
        acked: true,
        undocumented: true,
      };
    }

    out.push(reconciled);
  }

  // Detect fields removed mid-window that aren't already an `extra-in-sdk`
  // against latest. This happens when an older version had a field that
  // latest does not, but the SDK didn't declare it either — so latest
  // reports nothing and the fact that it was once there would be invisible.
  // We only emit these for diagnostic awareness if the registry entry
  // explicitly declares deprecation (otherwise the SDK already chose to
  // ignore the older field, no signal needed).
  // Implementation deferred — see plan §4 row "removed-in-window". Currently
  // covered by the `extra-in-sdk` → `removed-in-window` rewrite above.

  return out;
}

/** Pick the highest semver from a list of version strings. */
function pickLatestSemver(versions) {
  return [...versions].sort(semverCompare).pop();
}

/** Numeric semver compare: '10.7.0' > '9.5.1'. */
function semverCompare(a, b) {
  const pa = a.split('.').map((n) => parseInt(n, 10));
  const pb = b.split('.').map((n) => parseInt(n, 10));
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}

/**
 * The `knownSchemaBugs` entry that covers a drift. By default an entry covers
 * type mismatches on the field itself; it can list other drift kinds, which
 * then also apply to the field's children.
 */
export function findSchemaBug(registryEntry, { driftKind, field }) {
  return registryEntry?.knownSchemaBugs?.find((bug) =>
    bug.driftKinds
      ? bug.driftKinds.includes(driftKind) &&
        (field === bug.field || field.startsWith(`${bug.field}.`))
      : driftKind === 'type-mismatch' && field === bug.field
  );
}

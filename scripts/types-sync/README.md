# types-sync

Detects drift between the SDK's Zod schemas and the upstream WooCommerce REST API.

## What it does

For every `(zodSchema, route, kind)` tuple registered in `schema-map.ts`:

1. Loads a snapshot of the upstream WooCommerce REST schema (one big JSON
   document captured per WC version) from `snapshots/wc-<version>.json`.
2. Converts the Zod schema to JSON Schema via `z.toJSONSchema()` (Zod 4).
3. Normalises both sides into the same flat field map.
4. Diffs them, classifying each drift as one of:
   `missing-in-sdk`, `extra-in-sdk`, `type-mismatch`, `enum-drift`,
   `nullable-mismatch`, `optional-mismatch`.
5. Runs the route-coverage check: every upstream route in the latest snapshot
   must be either registered in `schema-map.ts` or explicitly allowlisted in
   `route-allowlist.json`. Unmapped, non-allowlisted routes emit
   `route-missing-sdk` records (severity `error`).
6. Runs the parameter-coverage check: when a registered route has no schema
   for its query or body, every parameter WC accepts there must be allowlisted
   under `params` in `route-allowlist.json`. The rest emit
   `param-missing-sdk` records (severity `error`).
7. Runs the response-coverage check: every registered route needs a response
   schema. The rest emit `response-missing-sdk` records (severity `error`).
   There is no allowlist; see `noUpstreamSchema` and `wrongUpstreamSchema`
   [below](#acknowledging-intentional-differences).
8. Runs the service-type check: every `this.http.get<T>(url)` of a service must
   name the response type registered for that endpoint. The rest emit
   `service-type-mismatch` records (severity `error`). A batch must type every
   operation it sends as an optional list, because WooCommerce answers only the
   ones that were sent. A URL that cannot be read is reported too.
9. Writes `out/drift.json` and `out/drift.md`. Exits non-zero on any `error`
   severity row.

The diff engine is surface-agnostic: admin (`wc/v3`), store (`wc/store/v1`),
and analytics (`wc-analytics`) all flow through the same code path.

## Local usage

Fast path (uses the latest committed snapshot — no docker needed):

```bash
pnpm types:sync:check
```

Full refresh (boots WP+WC, captures, then diffs):

```bash
pnpm types:sync
```

Drop a specific WC version:

```bash
WC_VERSION=9.4.0 pnpm types:sync:capture
pnpm types:sync:check --wc-version 9.4.0
```

List routes the upstream exposes that aren't yet mapped — handy for growing
the registry:

```bash
pnpm types:sync:routes
```

## Live responses

The drift check trusts the schemas WooCommerce publishes. Some are empty or
wrong, so the integration and flow suites also compare **every successful
response** they get with our Zod schemas. A test fails when a response

- does not match the type we declare, or
- contains a field we do not declare.

After both suites, `responses` looks at all of them together:

```bash
pnpm wp:env:up
cd packages/core && npx vitest run src/lib/tests/integration src/lib/tests/flow && cd ../..
pnpm types:sync:responses
```

It reports

- declared fields that no response contained,
- free-form values (`z.unknown()`) that had fields nothing compared,
- endpoints no test called, or that only answered with an empty list,
- services that promise a list where one item is sent, or the other way round.

All suites must run on one WooCommerce version. Fix the findings in this order:

1. The field is a typo, or WooCommerce never sends it: remove it.
2. WooCommerce sends it only from or up to a version: declare
   [`since` or `removedIn`](#declaring-woocommerce-versions).
3. The test data lacks it: extend
   `infra/wordpress/scripts/seed-response-fixtures.php`, or add a test.
4. A test store cannot produce it: add it to `unseen` or `uncalled` in
   `live-exemptions.json`, with a reason. Free-form values go to `open`, and
   fields we choose not to declare to `undeclared`. An exemption that is no
   longer needed is reported as a warning.

CI runs this against the latest supported version. The `live-oldest` workflow
runs it every week against the oldest, and files an issue when it fails.

## Adding a new resource

Call `schemaRegistry.add(schema, { ... })` in the `index.ts` of the resource, once
for its response, once for its query and once per request body. `check` fails
when a route is missing, or when its response or parameters are.

A schema has one registry entry, but many routes share a shape: the
single-item route of a collection, `/duplicate`, every `/batch` response.
List them in `alsoAt: [route, …]` and each is checked against WC like the
main `route`, with the same acknowledgements.

## Declaring WooCommerce versions

When a field doesn't exist in every version of the support window, say so in
its Zod metadata and make it optional:

```ts
billing_phone: z
  .string()
  .optional()
  .meta({ description: 'Billing phone.', since: '11.2' }),
```

- `since`: the first WooCommerce version that has the field.
- `removedIn`: the first version that no longer has it.

`check` compares both with the snapshots. A wrong version is reported as
`version-mismatch` (error), and a field that comes or goes without declaring
one as `version-undeclared` (warn). When a whole object is new, only the object
needs the version, not the fields inside it.

Keep `description` identical to WooCommerce's text. Versions of single enum
values can't be declared this way, so mention those in the description.

## Acknowledging intentional differences

WooCommerce is the source of truth, but its published schemas aren't always
right. When the SDK deliberately differs, record why on the registry entry
(`schemaRegistry.add(schema, { ... })`) instead of letting drift fail CI.
Each acknowledgement downgrades the matching drift to `info` and is labelled
in the report:

| Field                                               | Use when                                                                                                       |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `knownNullable: [field]`                            | The live API returns `null` for a field WC declares non-nullable.                                              |
| `openEnums: [field]`                                | WC's enum depends on site configuration (e.g. `payment_method` lists enabled gateways); the SDK uses a string. |
| `undocumented: [field]`                             | The live API accepts or returns a field WC's schema omits (e.g. checkout `payment_data`).                      |
| `knownSchemaBugs: [{ field, reason, driftKinds? }]` | WC's published type is wrong and the SDK follows the live API. `driftKinds` widens it beyond type mismatches.  |
| `noUpstreamSchema: reason`                          | WC publishes no schema for the endpoint, or an empty one (e.g. `/cart/extensions`). Stale once it does.        |
| `wrongUpstreamSchema: reason`                       | WC publishes a schema for something else than the response (e.g. `/products/{id}/duplicate`).                  |
| `noBody: ['<METHOD> <route>']`                      | The endpoint answers without a body; its service returns `unknown`.                                            |
| `deprecated: { fields }`                            | A field is kept for older WC versions in the support window.                                                   |

Some differences are never reported, because WooCommerce's schema carries
no signal for them:

- Path parameters (`id` in `/products/(?P<id>[\d]+)`) in request and query
  shapes: they're part of the URL, not the body.
- Read-only fields in request and query shapes. WP drops them from top-level
  args but leaves them in nested objects (`coupon_lines[].discount_type`).
- Optionality of nested fields when the upstream object doesn't say which of
  its fields are required. WC declares requiredness either JSON-Schema style
  (a `required` list) or WP style (`required: true` on the property); both
  are honoured.
- Nullability against an upstream `any` type.

Array element fields (`line_items[].price`) are only compared when the
snapshot records them; snapshots captured before element walking existed
don't, so re-capture to get element-level drift.

## Exit codes

`check` exits `0` when clean, `1` when drift is found (any `error`, or any
`warn` with `--strict`), and `2` when the tool itself fails (bad arguments,
missing snapshot, crash). CI only files a drift issue on `1`.

## Route allowlist

`route-allowlist.json` lists upstream routes that are intentionally not
modelled by the SDK. Each entry needs:

```json
{
  "surface": "admin",
  "route": "/wc/v3/system_status",
  "reason": "Diagnostics surface, not user-facing SDK target",
  "addedAt": "2026-05-02"
}
```

`reason` and `addedAt` are required. Empty values throw at load time so the
allowlist stays auditable instead of accumulating silent TODOs.

The same file has a `params` list, for parameters of registered routes that
the SDK deliberately has no schema for:

```json
{
  "surface": "store",
  "route": "/wc/store/v1/cart/apply-coupon",
  "kind": "request",
  "fields": ["code"],
  "reason": "Sent by applyCoupon() from its argument.",
  "addedAt": "2026-12-19"
}
```

List only the fields you checked, so a parameter WC adds later is still
reported. Prefer a registered schema: the field diff then covers types, enums
and versions too. Batch bodies are skipped, because WC publishes the
single-item arguments there.

To seed (or refresh) the allowlist after adding a new WC version:

```bash
pnpm types:sync:routes  # prints unmapped surface+route pairs
```

Paste each line you intend to skip into `route-allowlist.json` with a real
reason. Anything left out becomes a `route-missing-sdk` error in the report.

To bypass the coverage check for an ad-hoc run (e.g. while migrating a
surface), pass `--no-coverage-check` to the `check` subcommand.

## Files

| File                   | Role                                                                      |
| ---------------------- | ------------------------------------------------------------------------- |
| `cli.mjs`              | Entry point. Subcommands: `capture`, `check`, `responses`, `list-routes`. |
| `capture-upstream.mjs` | Fetches per-surface discovery JSON from a running WP+WC instance.         |
| `introspect-zod.mjs`   | `z.toJSONSchema` → normalised shape.                                      |
| `normalise.mjs`        | Shared normaliser used by both sides + `sortKeysDeep`.                    |
| `diff.mjs`             | Pure diff engine + severity matrix.                                       |
| `diff-entry.mjs`       | Diffs one registry entry against one snapshot.                            |
| `report.mjs`           | JSON + Markdown writers.                                                  |
| `schema-map.ts`        | The registry — only manual seam.                                          |
| `route-allowlist.json` | Upstream routes and params intentionally not modelled by the SDK.         |
| `field-versions.mjs`   | Checks `since` / `removedIn` against the snapshots.                       |
| `route-coverage.mjs`   | Allowlist loader + route, parameter and response coverage.                |
| `service-types.mjs`    | Compares the type each service promises with the registry.                |
| `live/`                | Comparison of live responses, and the `responses` report.                 |
| `live-exemptions.json` | Fields and endpoints the live tests cannot reach, with reasons.           |
| `snapshots/wc-*.json`  | Committed upstream snapshots, one per WC version.                         |
| `out/drift.{json,md}`  | Generated report (gitignored).                                            |

## Why not codegen?

Our Zod schemas carry hand-written JSDoc, conventions, and runtime
`looseObject` semantics that aren't easily round-tripped from JSON Schema.
This tool **compares and notifies**; updates remain a deliberate human edit.

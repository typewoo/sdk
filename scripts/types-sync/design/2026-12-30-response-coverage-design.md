# Full response coverage for types-sync

Status: approved on 2026-12-30

## Why

`cartExtensions.store()` was typed as `{ namespace, data, success }` for months,
while WooCommerce returns the whole cart. Cart fees were typed with `id`, while
WooCommerce sends `key`. Nothing reported either one:

- WooCommerce publishes an **empty** schema for `/cart/extensions` and a
  **wrong** one for fees. The drift check only compares us with what is
  published.
- The registry-completeness test did list the cart extensions schema, among 96
  others that need no entry of their own, in a CI step that is allowed to fail.
- Most of our schemas are `z.looseObject`, so live tests that call `safeParse`
  accept fields we never declared.

## Goal

Every response the SDK returns is compared with WooCommerce, both with the
published schema and with what a real store sends. Where that is not possible,
the reason is written down. A gap must never be silent.

### Non-goals

- Error response bodies, and the Typewoo plugin's own auth endpoints.
- Request bodies and query parameters. `computeParamCoverage` covers them.
- Behaviour that needs an outside service, such as real payments. These become
  written exemptions.
- Changes to how the SDK behaves at runtime.

### Anti-goals

- A long exemption list nobody reads. Each entry names one field or endpoint
  and has a reason, and an entry that no longer applies is reported.
- A check that always fails and is ignored. No `continue-on-error`.

## Where we are (WooCommerce 11.4.2)

- 139 routes are registered. For 22 of them, no response is compared:
  - 17 single-item admin routes. Their published schema is identical to the one
    of their list route in all 11 supported versions.
  - `/wc/store/v1/checkout/(?P<id>[\d]+)`, which differs from `/checkout` only
    in `create_account`.
  - 4 without a usable published schema: `/cart/extensions` and
    `/products/custom-fields/names` (empty), `/products/{id}/duplicate` (wrong)
    and `/products/{id}/variations/generate` (not the response it sends).
- The services have 205 methods. The live tests call roughly 128 of them:
  admin 94 of 145, store 12 of 38, analytics 22 of 22.

## Approaches

**1. What decides that something is covered**

- _Every exported schema is registered or contained in a registered one._ Small,
  but it asks about names, not endpoints. After the fix, the cart extensions
  schema would count as covered through the cart, although its route is never
  compared.
- **Chosen: every registered route has a response entry.** It asks the question
  we care about and matches the existing route and parameter coverage.

**2. How to find mistakes in what WooCommerce publishes**

- _A `safeParse` in each live test, as today._ Easy to forget, and it accepts
  undeclared fields.
- _Reading WooCommerce's PHP source._ Needs no store, but is fragile and does
  not see what filters and extensions add.
- **Chosen: record every response in the live tests** and compare them all in
  one place. New tests are covered without extra work.

## Design

Four parts, in this order, in one pull request (the owner's choice; the first
version of this design had one per part). #209, which fixes the two mistakes
above, is already merged.

**Type mistakes the checks find** are fixed one by one, each in its own commit
with its own test. A field WooCommerce never sends is corrected right away as a fix and named in the changelog, as in
#209, because code that reads it is already broken. A field that is merely
missing from our test data is not removed. It becomes an exemption, unless
WooCommerce's source shows that it is never sent.

### Part 1: every route has a response entry

- New drift kind `response-missing-sdk` (error): a registered route has no
  `response` entry. It sits next to `computeParamCoverage` and runs against the
  latest snapshot.
- The 17 single-item routes are added to `alsoAt` of their list's response.
  `/checkout/{id}` is added too, with `create_account` acknowledged.
- `noUpstreamSchema` now also applies when the published schema is empty, not
  only when it is missing. If WooCommerce starts publishing a real one, the
  entry is reported as stale (warn).
- New `wrongUpstreamSchema: '<reason>'` on a registry entry, for a published
  schema that describes something else than the response. The comparison still
  runs, but is shown as a single info row with the reason. If it finds nothing
  wrong any more, the entry is reported as stale (warn).
- The 4 routes above get an entry with one of these two, so there is no
  allowlist for responses. The reason sits next to the schema, and part 2 checks
  these routes against real responses.
- The "every exported schema is in schemaRegistry" tests and
  `TYPES_SYNC_REGISTRY` are removed. The other tests in `registry.spec.ts` stay.
  A forgotten endpoint is already reported as `route-missing-sdk`.
- `continue-on-error` is removed from `types-sync.yml`.

Done when `types:sync:check` reports 0 errors, removing any response entry makes
it fail, and a failing types-sync test turns the CI job red. Whether a red job
also prevents merging is a repository setting: `main` has no required checks
today, so it does not. The owner will add them after this pull request.

### Part 2: record and compare live responses

A vitest setup file for the integration and flow tests adds an interceptor to
every axios client and checks each successful response body as WooCommerce sent
it, with its method and URL. No spec has to opt in, so none can be missed. Only
field names are written to disk, never values.

The URL is matched to a registered route. When several match, the most specific
wins (`/products/attributes` before `/products/(?P<slug>[\S]+)`). As in the
drift check, a list is compared item by item with the registered item schema. A
method marked as having no body must have none.

A response entry covers every method of its route, unless an entry with its own
`method` exists for that method. Methods that answer without a body are marked on
the entry, per route: `DELETE /cart/items/{key}` and
`DELETE /cart/coupons/{code}` answer 204, while `DELETE /cart/items`, which
shares the same entry, answers with a list.

Batch responses need the item schema, because the registered batch schema says
nothing about its items:

- Admin: `create`, `update` and `delete` hold items of the parent route.
  `/settings/batch` is the exception: it returns settings, while its parent
  returns groups. An `{ id, error }` item is an error body and is skipped.
- Store: each entry of `responses` is compared as if it were its own request,
  using the method and path sent in the batch.

| #   | Rule                                                     | Reported                       |
| --- | -------------------------------------------------------- | ------------------------------ |
| 1   | The response does not parse with the registered schema   | in the test that made the call |
| 2   | The response has a field we do not declare, at any depth | in the test that made the call |
| 3   | We declare a field that no response contained            | after all live suites          |
| 4   | The SDK has an endpoint that no test called              | after all live suites          |

- Rules 1 and 2 apply to each response. Rule 3 applies to each schema, not to
  each route: 9 routes return the cart, and it is enough that one of them shows
  a fee. A schema that is another one with a new description
  (`CartExtensionsResponseSchema`) counts as the same schema.
- `null` counts as seen (rule 3). If a parent was never seen, only the parent is
  reported. Fields whose `since` / `removedIn` excludes the running WooCommerce
  version are skipped.
- Free-form values (`z.unknown()`, `z.record(…, z.unknown())`, `meta_data`
  values, `extensions`) are not looked into. Those that did contain an object
  are listed in the report without failing, which gives us the real shape of
  analytics `extended_info`.
- `_links`, which WordPress adds to admin responses, is ignored everywhere.
- Rules 3 and 4 need every live suite, so they run as a separate command after
  them. A run of a single spec only applies rules 1 and 2.
- Exemptions for rules 2 to 4 live in one JSON file, in the format of
  `route-allowlist.json` (reason and `addedAt` required, stale entries
  reported). What part 3 will cover is listed there as `not covered yet`.
- An endpoint is an HTTP method plus a route. The list comes from the service
  source, read with the TypeScript compiler API.

Done when restoring either original bug (cart extensions type, fee `id`) makes
CI fail without a test written for it.

### Part 3: call the remaining endpoints

Live tests for the roughly 77 methods that have none, store first, then admin.
It may be split by area. Test data is created by the test and removed after it,
or added to the seed scripts when it has to exist beforehand.

Done when no `not covered yet` entry is left.

### Part 4: services return the type of their route

A check that the response type in each `this.http.<verb><T>()` call is the type
of the schema registered for that route: `T`, `T[]` for lists, or the batch
envelope. It reuses the reader from part 2. Without it, the schema can be right
while the service promises something else.

Done when changing a service's response type to another valid type fails CI.

## Which WooCommerce versions

- Every pull request: `latest` from `support-window.json`, instead of whatever is
  newest. Otherwise a WooCommerce release that adds one field turns every open
  pull request red. New fields show up in the pull request that
  `wc-release-poll` opens for the release, which is where they belong.
- Weekly, added at the end of part 3: also the oldest supported version (10.7.0
  now). It is not known whether the live tests pass there; making them pass is
  part of that step. A failure opens or updates a tracking issue, as schema
  drift does today.

## Limits

- A field that only appears with a certain setting or plugin is seen only if the
  test store has it. Rule 3 turns these into written exemptions.
- Enum values are checked only as far as the test data uses them.

## Left to the builder

File names, how recordings are passed between vitest workers and the final
command, the report format, and how part 3 is split.

# Response coverage, PR 1: every route has a response entry

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `types:sync:check` fails when a registered route has no response entry, and the 22 routes without one get theirs.

**Architecture:** The per-entry diff moves out of `cli.mjs` into its own module so it can be tested, and learns two acknowledgements: no usable published schema, and a wrong one. A new coverage function next to `computeParamCoverage` reports registered routes without a `response` entry.

**Tech Stack:** Node ESM (`.mjs`), Zod 4 registry, vitest.

**Spec:** `scripts/types-sync/design/2026-12-30-response-coverage-design.md`, section "PR 1".

## Global Constraints

- No change to SDK runtime behaviour. New exports are schemas and types only.
- `pnpm types:sync:check` ends with 0 errors and the 4 warnings `main` has.
- Every acknowledgement carries a reason that appears in the report.
- Commits: conventional style, scope `types-sync` (`core` for SDK types).

## Review Focus

- WooCommerce starts publishing a schema for a route marked `noUpstreamSchema`: the entry is reported, and the schema is compared. (Task 1)
- A route marked with either acknowledgement disappears from WooCommerce: still an error, not hidden. (Task 1)
- A published schema marked wrong becomes right: the entry is reported. (Task 1)
- A route has a schema only for its request: still reported. (Task 2)
- A registered route is missing from the latest snapshot: reported once, as `route-missing-upstream`. (Task 2)

---

### Task 1: Acknowledge an unusable published schema

**Files:**

- Create: `scripts/types-sync/diff-entry.mjs`, `scripts/types-sync/__tests__/diff-entry.spec.ts`
- Modify: `scripts/types-sync/cli.mjs`, `packages/core/src/lib/types/schema-registry.ts`

**Interfaces (produced):**

- `upstreamSchemaFor(entry, snapshot): object | null` and `diffEntryAgainstSnapshot(entry, snapshot, options): DriftRecord[]`, moved unchanged from `cli.mjs`
- `RouteMeta.wrongUpstreamSchema?: string`
- Drift kinds `ack-stale` (warn) and `endpoint-wrong-upstream` (info)

- [ ] **Step 1:** Move the two functions to `diff-entry.mjs` and import them in `cli.mjs`. `pnpm types:sync:check` prints the same totals as before.
- [ ] **Step 2:** Write failing tests. Entry: a store response `{ id: string }` at `/r`.

| Acknowledgement       | Published response | Expected                                                                    |
| --------------------- | ------------------ | --------------------------------------------------------------------------- |
| none                  | no fields          | `extra-in-sdk` error for `id`                                               |
| `noUpstreamSchema`    | `null`             | one `endpoint-missing-upstream`, info, `provenance.schemaBug` is the reason |
| `noUpstreamSchema`    | no fields          | the same                                                                    |
| `noUpstreamSchema`    | `{ other }`        | `ack-stale` warn, plus the normal diff                                      |
| `wrongUpstreamSchema` | `{ other }`        | one `endpoint-wrong-upstream`, info, with the reason                        |
| `wrongUpstreamSchema` | `{ id: string }`   | `ack-stale` warn                                                            |
| either                | route absent       | `route-missing-upstream` error                                              |

- [ ] **Step 3:** Implement. "Wrong" means the diff has at least one `error`. In `cli.mjs`, `checkEntryFieldVersions` returns `[]` for an entry with `wrongUpstreamSchema`: the published versions describe something else.
- [ ] **Step 4:** Tests pass, totals unchanged. Commit.

### Task 2: Report routes without a response entry, and add the entries

**Files:**

- Modify: `scripts/types-sync/route-coverage.mjs`, `scripts/types-sync/cli.mjs`, `scripts/types-sync/__tests__/route-coverage.spec.ts`
- Modify: the `index.ts` that registers each list response under `packages/core/src/lib/types/{admin,store}`
- Create: `packages/core/src/lib/types/admin/products/product-custom-field-name.schema.ts` with `AdminProductCustomFieldNameSchema = z.string()`

**Interfaces (produced):**

- `computeResponseCoverage(snapshot, registry): DriftRecord[]`. Drift kind `response-missing-sdk`, severity `error`, kind `response`, field `<endpoint>`

- [ ] **Step 1:** Write failing tests: a route with only a `request` entry is reported; a route with a `response` entry is not; a registered route absent from the snapshot is not.
- [ ] **Step 2:** Implement it and call it in `runCheck` with the other coverage checks. `pnpm types:sync:check` now lists exactly 22 `response-missing-sdk` errors.
- [ ] **Step 3:** Add the 17 single-item routes and `/wc/store/v1/checkout/(?P<id>[\d]+)` to `alsoAt` of their list's response entry. Acknowledge `create_account` with `undocumented`.
- [ ] **Step 4:** Register the other 4:

| Route                                 | Schema                                        | Acknowledgement       |
| ------------------------------------- | --------------------------------------------- | --------------------- |
| store `/cart/extensions`              | `CartExtensionsResponseSchema`                | `noUpstreamSchema`    |
| admin `/products/custom-fields/names` | `AdminProductCustomFieldNameSchema`           | `noUpstreamSchema`    |
| admin `/products/{id}/duplicate`      | `AdminProductDuplicateResponseSchema`         | `wrongUpstreamSchema` |
| admin `/variations/generate`          | `AdminProductVariationGenerateResponseSchema` | `wrongUpstreamSchema` |

- [ ] **Step 5:** `pnpm types:sync:check` reports 0 errors and 4 warnings. Removing one `alsoAt` route makes it exit 1. Commit.

### Task 3: Replace the export-name test and make CI block

**Files:**

- Modify: `scripts/types-sync/__tests__/registry.spec.ts`, `.github/workflows/types-sync.yml`, `scripts/types-sync/README.md`, `scripts/types-sync/route-coverage.mjs` (header comment), `.github/skills/types-sync-drift/SKILL.md`

- [ ] **Step 1:** Remove the "every exported … schema is in schemaRegistry" tests and `TYPES_SYNC_REGISTRY`. Keep the `alsoAt` and duplicate tests.
- [ ] **Step 2:** In `types-sync.yml`, run `pnpm types:sync:test` without `continue-on-error`, also when the diff step failed, so both results are visible.
- [ ] **Step 3:** Document the response check, the two acknowledgements and the new drift kinds in the README and the skill.
- [ ] **Step 4:** Run the types-sync tests, the core unit suite, build, spec typecheck, lint and prettier. Commit.

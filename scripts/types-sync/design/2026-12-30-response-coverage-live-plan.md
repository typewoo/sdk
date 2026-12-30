# Response coverage, parts 2 to 4: live responses

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Every response the SDK returns is compared with what a real WooCommerce store sends, and every service method is called by a live test and promises the registered type.

**Architecture:** Pure modules under `scripts/types-sync/live/` match a URL to a registry entry and compare a body with its schema. A vitest setup file runs them on every response of the live suites and writes down which fields and endpoints were seen. `types:sync:responses` reads those recordings and the service sources after the suites.

**Tech Stack:** Node ESM, Zod 4 `toJSONSchema`, TypeScript compiler API, vitest.

**Spec:** `scripts/types-sync/design/2026-12-30-response-coverage-design.md`, parts 2 to 4.

## Global Constraints

- No change to SDK runtime behaviour. Type mistakes are fixed one by one, each in its own commit.
- A field WooCommerce never sends is removed. One that is only missing from the test data becomes an exemption.
- Every exemption names one field or endpoint, with `reason` and `addedAt`. One that no longer applies is reported.
- Recordings hold field names, never values.
- Live tests remove what they create.

## Review Focus

- A URL that matches several routes (`/products/attributes`, `/settings/batch`) is compared with the most specific one.
- A response with a field we do not declare inside a list, a record or a union: reported with its full path.
- A live spec that crashed or was not run: `types:sync:responses` says so instead of passing or listing hundreds of fields.
- An SDK endpoint in a service that the reader cannot understand: an error, not skipped.
- PHP's empty array where we declare an object.

---

### Task 1: Match and compare

**Files:** Create `live/match-route.mjs`, `live/compare-body.mjs`, `__tests__/live-match-route.spec.ts`, `__tests__/live-compare-body.spec.ts`

**Produces:** `matchRoute(url, routes): string | null`; `compareBody(zod, body): { issues: {rule, path, message}[], seen: string[], open: string[] }`; `declaredFields(zod): { path, since?, removedIn? }[]`; `compareResponse({ method, url, body, requestBody }, registry): { entry, results }`

- [ ] Tests, implementation, commit.

### Task 2: Check every response of the live suites

**Files:** Create `packages/core/src/lib/tests/helpers/live-setup.ts`; modify `packages/core/vite.config.ts`, `schema-registry.ts` (`noBody: HttpMethod[]`)

- [ ] The interceptor runs before the SDK's own, `afterEach` fails the test that caused a finding, recordings go to `test-output/live/`.
- [ ] Run the live suites. Fix each type mistake with its own commit.

### Task 3: What was never seen or called

**Files:** Create `live/service-endpoints.mjs`, `live/response-coverage.mjs`, `live-exemptions.json`, specs; modify `cli.mjs` (`responses`), `package.json` (`types:sync:responses`)

- [ ] Tests, implementation, commit.

### Task 4: Services promise the registered type

**Files:** `live/service-endpoints.mjs` and its spec, `cli.mjs check`

- [ ] Changing one service's response type to another valid type makes `check` fail.

### Task 5: Live tests for the remaining endpoints

- [ ] Store, then admin, until no `not covered yet` exemption is left.

### Task 6: CI

**Files:** `ci.yml`, `coverage-report.yml`, a weekly workflow for the oldest supported version, README, skill

- [ ] Pin WooCommerce to `support-window.json`'s `latest`, run `types:sync:responses` after the suites.
- [ ] Final verification and a fresh review of the branch.

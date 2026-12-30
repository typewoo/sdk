/**
 * Vitest setup for the live suites (integration and flow).
 *
 * Checks every successful response the SDK receives, exactly as WooCommerce
 * sent it, against the schema registered for its route, and fails the test
 * that made the call. It hooks into axios itself, so no spec has to opt in.
 *
 * It also writes down which endpoints were called and which fields were seen
 * (names only, never values). After the suites, `pnpm types:sync:responses`
 * reads that to find what no test reached.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import axios, { type AxiosInstance, type AxiosResponse } from 'axios';
import { afterAll, afterEach, expect } from 'vitest';

/* eslint-disable @nx/enforce-module-boundaries -- the checks belong to the
   types-sync tool, which is not a package that could be imported by name */
import { compareResponse } from '../../../../../../scripts/types-sync/live/compare-body.mjs';
import { loadLiveExemptions } from '../../../../../../scripts/types-sync/live/exemptions.mjs';
import { createRecording } from '../../../../../../scripts/types-sync/live/recording.mjs';
import { SCHEMA_MAP } from '../../../../../../scripts/types-sync/schema-map.js';
/* eslint-enable @nx/enforce-module-boundaries */

const TESTS_DIR = resolve(__dirname, '..');
const OUT_DIR = resolve(__dirname, '../../../../test-output/live');

const recording = createRecording(loadLiveExemptions());
let unreported: string[] = [];

function check(response: AxiosResponse): void {
  const { config, data } = response;
  const results = compareResponse(
    {
      method: (config.method ?? 'get').toUpperCase(),
      url: config.url ?? '',
      body: data,
      requestBody:
        typeof config.data === 'string' && config.data
          ? JSON.parse(config.data)
          : undefined,
    },
    SCHEMA_MAP
  );
  unreported.push(...recording.add(results, data));
}

const originalCreate = axios.create;
axios.create = (...args): AxiosInstance => {
  const client = originalCreate.apply(axios, args);
  // Added before the SDK's own interceptors, so it sees the response first.
  client.interceptors.response.use((response) => {
    check(response);
    return response;
  });
  return client;
};

function failOnFindings(): void {
  const findings = unreported;
  unreported = [];
  // In the message too: vitest prints failures with the same message only once.
  expect(
    findings,
    `WooCommerce and our types disagree:\n${findings.join('\n')}`
  ).toEqual([]);
}

afterEach(failOnFindings);

afterAll(() => {
  axios.create = originalCreate;
  const spec = relative(TESTS_DIR, expect.getState().testPath ?? '').replace(
    /\\/g,
    '/'
  );
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    resolve(OUT_DIR, `${spec.replace(/\W+/g, '-')}.json`),
    JSON.stringify({ spec, ...recording.toJSON() }, null, 2)
  );
  failOnFindings();
});

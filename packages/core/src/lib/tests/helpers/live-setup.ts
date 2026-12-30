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

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import axios, { type AxiosInstance, type AxiosResponse } from 'axios';
import { afterAll, afterEach, expect } from 'vitest';

/* eslint-disable @nx/enforce-module-boundaries -- the checks belong to the
   types-sync tool, which is not a package that could be imported by name */
import { compareResponse } from '../../../../../../scripts/types-sync/live/compare-body.mjs';
import { loadLiveExemptions } from '../../../../../../scripts/types-sync/live/exemptions.mjs';
import { restPath } from '../../../../../../scripts/types-sync/live/match-route.mjs';
import { createRecording } from '../../../../../../scripts/types-sync/live/recording.mjs';
import { SCHEMA_MAP } from '../../../../../../scripts/types-sync/schema-map.js';
/* eslint-enable @nx/enforce-module-boundaries */

const TESTS_DIR = resolve(__dirname, '..');
const OUT_DIR = resolve(__dirname, '../../../../test-output/live');

const recording = createRecording(loadLiveExemptions());
let unreported: string[] = [];

const spec = relative(TESTS_DIR, expect.getState().testPath ?? '').replace(
  /\\/g,
  '/'
);
const recordingFile = resolve(OUT_DIR, `${spec.replace(/\W+/g, '-')}.json`);
// If this run stops half-way, the previous recording must not stand for it.
rmSync(recordingFile, { force: true });

function check(response: AxiosResponse): void {
  const { config, data } = response;
  const method = (config.method ?? 'get').toUpperCase();
  const url = config.url ?? '';
  const results = compareResponse(
    {
      method,
      url,
      body: data,
      requestBody:
        typeof config.data === 'string' && config.data
          ? JSON.parse(config.data)
          : undefined,
    },
    SCHEMA_MAP
  );
  if (results.length === 0 && /^\/wc(-analytics)?\//.test(restPath(url))) {
    unreported.push(`${method} ${restPath(url)}: no response is registered`);
  }
  unreported.push(...recording.add(results, data));
}

/** Never throws: the SDK would take it for a failed request. */
function observe(response: AxiosResponse): AxiosResponse {
  try {
    check(response);
  } catch (error) {
    unreported.push(`${response.config.url}: could not be checked: ${error}`);
  }
  return response;
}

const originalCreate = axios.create;
axios.create = (...args): AxiosInstance => {
  const client = originalCreate.apply(axios, args);
  // Added before the SDK's own interceptors, so it sees the response first.
  client.interceptors.response.use(observe);
  return client;
};

// The SDK repeats a request with the default client after a token refresh.
const defaultObserver = axios.interceptors.response.use(observe);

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
  axios.interceptors.response.eject(defaultObserver);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    recordingFile,
    JSON.stringify({ spec, ...recording.toJSON() }, null, 2)
  );
  failOnFindings();
});

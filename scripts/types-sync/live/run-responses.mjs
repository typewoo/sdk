/** `cli.mjs responses`: reports what the live suites did not reach. */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadLiveExemptions } from './exemptions.mjs';
import { computeLiveCoverage } from './response-coverage.mjs';
import { readServiceEndpoints } from './service-endpoints.mjs';

const CORE = new URL('../../../packages/core/', import.meta.url);
const TESTS_DIR = fileURLToPath(new URL('src/lib/tests/', CORE));
/** Written by `packages/core/src/lib/tests/helpers/live-setup.ts`. */
const RECORDINGS_DIR = fileURLToPath(new URL('test-output/live/', CORE));

const KIND_TITLES = {
  'not-recorded': 'Not recorded',
  'schema-never-seen': 'Schemas no live response used',
  'field-never-seen': 'Declared fields no live response contained',
  'endpoint-never-called': 'SDK endpoints no live test called',
  'endpoint-list-mismatch':
    'Services that promise a list for one item, or the other way round',
  'endpoint-unknown': 'SDK endpoints that could not be checked',
  'exemption-stale': 'Exemptions no longer needed',
};

function liveSpecs() {
  return ['integration', 'flow'].flatMap((suite) =>
    readdirSync(join(TESTS_DIR, suite), { recursive: true })
      .map((file) => `${suite}/${file}`.replaceAll('\\', '/'))
      .filter((file) => file.endsWith('.spec.ts'))
  );
}

function recordings() {
  if (!existsSync(RECORDINGS_DIR)) return [];
  return readdirSync(RECORDINGS_DIR)
    .filter((file) => file.endsWith('.json'))
    .map((file) =>
      JSON.parse(readFileSync(join(RECORDINGS_DIR, file), 'utf8'))
    );
}

/** Prints the report and returns the number of errors. */
export function runResponses(registry) {
  const { findings, wcVersion, open } = computeLiveCoverage({
    specs: liveSpecs(),
    recordings: recordings(),
    endpoints: readServiceEndpoints(),
    registry,
    exemptions: loadLiveExemptions(),
  });

  for (const [kind, title] of Object.entries(KIND_TITLES)) {
    const rows = findings.filter((f) => f.kind === kind);
    if (rows.length === 0) continue;
    console.log(`\n${title} (${rows.length}):`);
    for (const { subject, message } of rows) {
      console.log(`  - ${subject}: ${message}`);
    }
  }
  if (open.length > 0) {
    console.log(`\nFree-form values that had fields, not compared:`);
    for (const path of open) console.log(`  - ${path}`);
  }

  const errors = findings.filter((f) => f.severity === 'error').length;
  console.error(
    `[responses] ${errors} error / ${findings.length - errors} warn` +
      (wcVersion ? ` (WooCommerce ${wcVersion})` : '')
  );
  return errors;
}

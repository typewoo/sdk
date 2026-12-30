/**
 * Loads `live-exemptions.json`: what the live response checks may let through.
 *
 * - `undeclared`: a field WooCommerce sends and we deliberately do not declare
 * - `unseen`: a declared field that no response of the test store contains
 * - `open`: a value we deliberately declare as free-form, so not compared
 * - `uncalled`: an endpoint that no live test can call
 *
 * Each entry names one field or endpoint and says why, like
 * `route-allowlist.json`. One that is no longer needed is reported.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../live-exemptions.json', import.meta.url));

const REQUIRED_KEYS = {
  undeclared: ['schema', 'field', 'reason', 'addedAt'],
  unseen: ['schema', 'field', 'reason', 'addedAt'],
  open: ['schema', 'field', 'reason', 'addedAt'],
  uncalled: ['method', 'route', 'reason', 'addedAt'],
};

export function parseLiveExemptions(raw) {
  for (const section of Object.keys(raw)) {
    if (!(section in REQUIRED_KEYS)) {
      throw new Error(`live-exemptions.json: unknown section \`${section}\``);
    }
  }
  const parsed = {};
  for (const [section, keys] of Object.entries(REQUIRED_KEYS)) {
    parsed[section] = raw[section] ?? [];
    for (const entry of parsed[section]) {
      const missing = keys.find(
        (key) => typeof entry[key] !== 'string' || !entry[key].trim()
      );
      if (missing) {
        throw new Error(
          `live-exemptions.json: an entry in \`${section}\` needs a non-empty \`${missing}\`: ${JSON.stringify(
            entry
          )}`
        );
      }
    }
  }
  return parsed;
}

export function loadLiveExemptions(file = FILE) {
  return parseLiveExemptions(JSON.parse(readFileSync(file, 'utf8')));
}

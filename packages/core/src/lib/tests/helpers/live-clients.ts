import { expect } from 'vitest';
// eslint-disable-next-line @nx/enforce-module-boundaries -- not a package
import { compareVersions } from '../../../../../../scripts/types-sync/field-versions.mjs';
import { createTypewoo } from '../../../index.js';
import type { TypewooClient } from '../../../index.js';
import {
  getAdminAppPassword,
  getAdminUser,
  getWpUrl,
} from './integration-config.js';

/** A guest with a cart of their own. */
export const createGuest = (): TypewooClient =>
  createTypewoo({ baseUrl: getWpUrl() });

export const createAdmin = (): TypewooClient =>
  createTypewoo({
    baseUrl: getWpUrl(),
    admin: {
      consumer_key: getAdminUser(),
      consumer_secret: getAdminAppPassword(),
      useAuthInterceptor: true,
    },
  });

/** Whether the test store runs this WooCommerce version, or a newer one. */
export async function storeHasVersion(version: string): Promise<boolean> {
  const { environment } = await ok(createAdmin().admin.systemStatus.get());
  return compareVersions(environment.version, version) >= 0;
}

/**
 * The data of a call that must succeed. Its shape needs no check here:
 * `live-setup.ts` compares every response with our types.
 */
export async function ok<T>(
  call: PromiseLike<{
    data?: T | null;
    error?: { code?: string; message?: string } | null;
  }>
): Promise<T> {
  const { data, error } = await call;
  expect(error, `${error?.code}: ${error?.message}`).toBeFalsy();
  return data as T;
}

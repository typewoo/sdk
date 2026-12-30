/**
 * Checks that every service promises the response type that is registered for
 * the endpoint it calls: the `T` of `this.http.get<T>(url)`.
 *
 * The drift check and the live tests look at registered schemas only. Without
 * this, a service could return any other type and nothing would notice.
 *
 * Whether an endpoint answers one item or a list is not in the registry, so
 * that part is compared with the live responses, by `cli.mjs responses`.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import { batchItemEntries, responseEntry } from './live/compare-body.mjs';
import { routesOfEndpoint } from './live/service-endpoints.mjs';

const TYPES_DIR = fileURLToPath(
  new URL('../../packages/core/src/lib/types', import.meta.url)
);

/** Endpoints of the Typewoo plugin are not in the registry. */
const isWooCommerce = (path) => !path.startsWith('/typewoo/');

/** Every type alias of the SDK, from its source files. */
export function loadTypeAliases(dir = TYPES_DIR) {
  return readTypeAliases(
    readdirSync(dir, { recursive: true })
      .map((file) => join(dir, String(file)))
      .filter((file) => file.endsWith('.ts'))
      .map((file) =>
        ts.createSourceFile(
          file,
          readFileSync(file, 'utf8'),
          ts.ScriptTarget.Latest
        )
      )
  );
}

/**
 * Types are looked up by name, so a name may stand for one type only.
 *
 * @returns {Map<string, ts.TypeNode>} type name → what it stands for
 */
export function readTypeAliases(sources) {
  const aliases = new Map();
  const files = new Map();
  for (const source of sources) {
    for (const alias of source.statements.filter(ts.isTypeAliasDeclaration)) {
      const name = alias.name.text;
      if (aliases.has(name)) {
        throw new Error(
          `two types are named ${name}: in ${files.get(name)} and in ${
            source.fileName
          }`
        );
      }
      aliases.set(name, alias.type);
      files.set(name, source.fileName);
    }
  }
  return aliases;
}

/**
 * @param {object} input
 * @param {object[]} input.endpoints from `readServiceEndpoints`
 * @param {object[]} input.registry SCHEMA_MAP
 * @param {Map<string, ts.TypeNode>} input.aliases from `loadTypeAliases`
 * @param {Map<string, import('zod').ZodType>} input.schemas by export name
 * @returns {object[]} drift records
 */
export function computeServiceTypes({ endpoints, registry, aliases, schemas }) {
  const responses = registry.filter((e) => e.kind === 'response');
  const routes = [...new Set(responses.map((e) => e.route))];

  /** The definition of the schema a type is inferred from. */
  const definitionOf = (type) => {
    if (type.kind === ts.SyntaxKind.StringKeyword) return 'string';
    if (!ts.isTypeReferenceNode(type)) return undefined;
    const name = nameOf(type.typeName);
    if (name === 'z.infer' || name === 'z.output') {
      const [query] = type.typeArguments ?? [];
      return query && ts.isTypeQueryNode(query)
        ? schemas.get(nameOf(query.exprName))?._zod.def
        : undefined;
    }
    return aliases.has(name) ? definitionOf(aliases.get(name)) : undefined;
  };

  const isTypeOf = (type, { zod }) => {
    const item = ts.isArrayTypeNode(type) ? type.elementType : type;
    const definition = definitionOf(item);
    return definition === 'string'
      ? zod._zod.def.type === 'string'
      : definition !== undefined && definition === zod._zod.def;
  };

  return endpoints.flatMap((endpoint) => {
    const { service, member, method, path, error, call } = endpoint;
    const type = call.typeArguments?.[0];
    const report = (at, message, { operation, found } = { found: type }) => ({
      surface: at?.surface ?? 'services',
      route: at?.route ?? path ?? service,
      kind: 'response',
      field: `${service}.${member}()${operation ? ` ${operation}` : ''}`,
      driftKind: 'service-type-mismatch',
      severity: 'error',
      sdk: found ? found.getText().replace(/\s+/g, ' ') : '(none)',
      upstream: message,
    });

    if (path === null) return [report(null, error)];
    if (!isWooCommerce(path)) return [];
    const possible = routesOfEndpoint(path, routes);
    if (possible.length === 0) {
      return [report(null, 'its route is not registered')];
    }

    return possible.flatMap((route) => {
      const entry = responseEntry(responses, method, route);
      if (!entry) return [report({ route }, `no response for ${method}`)];

      if (entry.noBody?.includes(`${method} ${route}`)) {
        const isUnknown = type?.kind === ts.SyntaxKind.UnknownKeyword;
        return isUnknown ? [] : [report(entry, 'unknown')];
      }
      if (!type) return [report(entry, entry.name)];

      if (route.endsWith('/batch') && ts.isTypeLiteralNode(type)) {
        const items = batchItemEntries(responses, route);
        const promised = membersByName(type);
        const sent = membersByName(requestType(call));
        if (sent.size === 0) {
          const message = 'the operations it sends, as the second type';
          return [report(entry, message, { found: call.typeArguments[1] })];
        }
        const operations = new Set([...sent.keys(), ...promised.keys()]);
        return [...operations].flatMap((operation) => {
          const found = promised.get(operation)?.type;
          const item = items[operation];
          const problem = (message) => [
            report(entry, message, { operation, found }),
          ];
          if (!item) return problem('create, update or delete');
          const answers =
            operation === 'delete' ? answersToDeletion(item) : [item];
          if (!found || !answers.some((a) => isTypeOf(found, a))) {
            return problem(item.name);
          }
          if (!ts.isArrayTypeNode(found)) {
            return problem(`a list of ${item.name}`);
          }
          // WooCommerce answers only the operations that were sent.
          const envelope = entry.zod._zod.def.shape?.[operation];
          return envelope?._zod.def.type === 'optional' &&
            !promised.get(operation).questionToken
            ? problem('optional')
            : [];
        });
      }
      return isTypeOf(type, entry) ? [] : [report(entry, entry.name)];
    });
  });
}

/** The request type of a call; `typeof x` is the type of the parameter. */
function requestType(call) {
  const type = call.typeArguments?.[1];
  if (!type || !ts.isTypeQueryNode(type)) return type;
  let at = call.parent;
  while (at && !ts.isMethodDeclaration(at)) at = at.parent;
  return at?.parameters.find(
    (p) => p.name.getText() === type.exprName.getText()
  )?.type;
}

/** The members of `{ … }` by name; none for any other type. */
function membersByName(type) {
  return new Map(
    type && ts.isTypeLiteralNode(type)
      ? type.members.map((member) => [member.name?.getText(), member])
      : []
  );
}

/**
 * A single deletion may answer in several ways, depending on `force`. A batch
 * always forces it, so its service can promise the one that applies.
 */
function answersToDeletion(entry) {
  const { type, options = [] } = entry?.zod._zod.def ?? {};
  return [entry, ...(type === 'union' ? options.map((zod) => ({ zod })) : [])];
}

/** `X`, or `z.infer`. */
function nameOf(node) {
  return ts.isIdentifier(node)
    ? node.text
    : `${nameOf(node.left)}.${node.right.text}`;
}

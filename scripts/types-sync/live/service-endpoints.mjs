/**
 * Reads the endpoints of the SDK from its service classes: every
 * `this.http.<verb><T>(url)` call, with the URL it builds.
 *
 * A URL the reader does not understand is returned with an `error`, so an
 * endpoint is never left out silently.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import { literalLength, restPath } from './match-route.mjs';

export const SERVICES_DIR = fileURLToPath(
  new URL('../../../packages/core/src/lib/services', import.meta.url)
);

const VERBS = new Set(['get', 'post', 'put', 'delete']);

/** Where the endpoints the SDK calls live. */
const API_ROOT = /^\/(wc|wc-analytics|typewoo)\//;

/** Stands for a path parameter, e.g. `/wc/v3/orders/{}`. */
const PARAM = '{}';

class UnreadableUrl extends Error {}

/** Service source files, as absolute paths. */
export function serviceFiles(dir = SERVICES_DIR) {
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.service.ts'))
    .map((file) => join(dir, file));
}

/** All endpoints of the SDK's services. */
export function readServiceEndpoints(dir = SERVICES_DIR) {
  return serviceFiles(dir).flatMap((file) =>
    readEndpoints(
      ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true
      )
    )
  );
}

/**
 * @param {ts.SourceFile} source parsed with parent pointers
 * @returns {{
 *   service: string, member: string, method: string,
 *   path: string | null, error?: string,
 *   list: boolean,  // whether its type is a list
 *   call: ts.CallExpression,
 * }[]}
 */
export function readEndpoints(source) {
  const endpoints = [];
  const visit = (node) => {
    if (isHttpCall(node)) endpoints.push(describeCall(node, source));
    ts.forEachChild(node, visit);
  };
  visit(source);
  return endpoints;
}

function isHttpCall(node) {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    VERBS.has(node.expression.name.text) &&
    node.expression.expression.getText() === 'this.http'
  );
}

function describeCall(call, source) {
  const method = findParent(call, ts.isMethodDeclaration);
  const service = findParent(call, ts.isClassDeclaration);
  const type = call.typeArguments?.[0];
  const endpoint = {
    service: service?.name?.text ?? source.fileName,
    member: method?.name.getText() ?? '?',
    method: call.expression.name.text.toUpperCase(),
    list: !!type && ts.isArrayTypeNode(type),
    call,
  };
  try {
    const url = call.arguments[0];
    const path = restPath(readUrl(url, service, call));
    if (!API_ROOT.test(path)) throw unreadable(resolveConstant(url, call));
    return { ...endpoint, path };
  } catch (err) {
    if (!(err instanceof UnreadableUrl)) throw err;
    return { ...endpoint, path: null, error: err.message };
  }
}

const unreadable = (node) =>
  new UnreadableUrl(`cannot read the URL \`${node.getText()}\``);

function findParent(node, matches) {
  let at = node.parent;
  while (at && !matches(at)) at = at.parent;
  return at;
}

/** The URL up to its query, with path parameters as `{}`. */
function readUrl(node, service, call) {
  if (ts.isStringLiteralLike(node)) return node.text;
  const value = resolveConstant(node, call);
  if (value !== node) return readUrl(value, service, call);
  if (ts.isTemplateExpression(node)) {
    let url = node.head.text;
    for (const { expression, literal } of node.templateSpans) {
      if (url.includes('?')) break;
      const text =
        readProperty(expression, service) ??
        readPart(expression, service, call);
      if (text) url += text;
      else if (url.endsWith('/')) url += PARAM;
      // `/orders/${id}${query}`: only a query may follow a complete segment.
      else if (isQuery(expression, call)) break;
      else throw unreadable(expression);
      url += literal.text;
    }
    return url.split('?')[0];
  }
  throw unreadable(node);
}

/** The text of a constant inside a URL, e.g. `const endpoint = '…'`. */
function readPart(node, service, call) {
  const value = resolveConstant(node, call);
  return value !== node &&
    (ts.isStringLiteralLike(value) || ts.isTemplateExpression(value))
    ? readUrl(value, service, call)
    : undefined;
}

/** Whether a value is a query, with its `?`, or nothing. */
function isQuery(node, call) {
  const value = resolveConstant(node, call);
  if (ts.isConditionalExpression(value)) {
    return isQuery(value.whenTrue, call) && isQuery(value.whenFalse, call);
  }
  if (ts.isStringLiteralLike(value)) return /^(\?|$)/.test(value.text);
  return ts.isTemplateExpression(value) && value.head.text.startsWith('?');
}

/** What a `const` was set to, or the node itself. */
function resolveConstant(node, call) {
  return (ts.isIdentifier(node) && findConstant(node.text, call)) || node;
}

/** The initialiser of `const <name>` in the functions around the call. */
function findConstant(name, call) {
  let found;
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText() === name &&
      node.initializer &&
      node.parent.flags & ts.NodeFlags.Const // a `let` may change later
    ) {
      found = node.initializer;
    }
    if (!found) ts.forEachChild(node, visit);
  };
  for (let at = call.parent; at && !found; at = at.parent) {
    if (ts.isBlock(at)) at.statements.forEach(visit);
    if (ts.isMethodDeclaration(at)) break;
  }
  return found;
}

/** The value of `this.<property>` when it is a string constant. */
function readProperty(node, service) {
  if (
    !ts.isPropertyAccessExpression(node) ||
    node.expression.kind !== ts.SyntaxKind.ThisKeyword
  ) {
    return undefined;
  }
  const property = service?.members.find(
    (m) => ts.isPropertyDeclaration(m) && m.name.getText() === node.name.text
  );
  return property?.initializer && ts.isStringLiteralLike(property.initializer)
    ? property.initializer.text
    : undefined;
}

/**
 * The registered routes an endpoint path can mean. A `{}` can stand for
 * several, e.g. a product by ID or by slug.
 */
export function routesOfEndpoint(path, routes) {
  const segments = path.split('/');
  const candidates = routes.filter((route) => {
    const parts = route.split('/');
    return (
      parts.length === segments.length &&
      parts.every((part, i) =>
        part.startsWith('(?P<')
          ? segments[i] === PARAM || matchesParam(part, segments[i])
          : part === segments[i]
      )
    );
  });
  const best = Math.max(...candidates.map(literalLength));
  return candidates.filter((route) => literalLength(route) === best);
}

function matchesParam(part, segment) {
  return new RegExp(`^${part.replace('(?P<', '(?<')}$`).test(segment);
}

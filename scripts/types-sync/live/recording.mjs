/**
 * Collects the results of `compareResponse` for one live spec: which endpoints
 * were called and which fields were seen. Names only, never values.
 */

export function createRecording(exemptions) {
  const calls = new Map();
  const fields = new Map();
  const reported = new Set();
  let wcVersion = null;

  const isExempt = (schema, field) =>
    exemptions.undeclared.some((e) => e.schema === schema && e.field === field);

  return {
    /** Adds results and returns the findings that were not reported yet. */
    add(results, body) {
      const findings = [];
      for (const result of results) {
        const { method, route, schema, list } = result;
        if (method !== 'BATCH') {
          const key = `${method} ${route} ${list}`;
          const empty =
            Array.isArray(body) &&
            body.length === 0 &&
            calls.get(key)?.empty !== false;
          calls.set(key, { method, route, list, empty });
        }
        if (route === '/wc/v3/system_status') {
          wcVersion = body?.environment?.version ?? wcVersion;
        }
        if (!fields.has(schema)) {
          fields.set(schema, {
            seen: new Set(),
            open: new Set(),
            exempted: new Set(),
          });
        }
        const known = fields.get(schema);
        result.seen.forEach((path) => known.seen.add(path));
        result.open.forEach((path) => known.open.add(path));

        for (const { rule, path, message } of result.issues) {
          if (rule === 'undeclared' && isExempt(schema, path)) {
            known.exempted.add(path);
            continue;
          }
          const finding = `${method} ${route} (${schema}) ${path}: ${message}`;
          if (!reported.has(finding)) findings.push(finding);
          reported.add(finding);
        }
      }
      return findings;
    },

    toJSON() {
      const sorted = (set) => [...set].sort();
      return {
        wcVersion,
        calls: [...calls.values()],
        fields: Object.fromEntries(
          [...fields].map(([schema, { seen, open, exempted }]) => [
            schema,
            {
              seen: sorted(seen),
              open: sorted(open),
              exempted: sorted(exempted),
            },
          ])
        ),
      };
    },
  };
}

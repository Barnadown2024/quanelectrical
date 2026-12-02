import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export function database(file = ":memory:") {
  const sql = new DatabaseSync(file);
  sql.exec(
    readFileSync(
      new URL("../../migrations/0003_content_admin.sql", import.meta.url),
      "utf8",
    ),
  );
  const wrap = (query, values = []) => ({
    bind(...v) {
      return wrap(query, v);
    },
    async first() {
      return sql.prepare(query).get(...values) || null;
    },
    async all() {
      return { results: sql.prepare(query).all(...values) };
    },
    async run() {
      const r = sql.prepare(query).run(...values);
      return { success: true, meta: { changes: Number(r.changes) } };
    },
  });
  return {
    prepare: (q) => wrap(q),
    async batch(statements) {
      sql.exec("BEGIN");
      try {
        const results = [];
        for (const s of statements) results.push(await s.run());
        sql.exec("COMMIT");
        return results;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
    exec: (q) => sql.exec(q),
  };
}

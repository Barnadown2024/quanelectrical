import fs from "node:fs";
import records from "../src/lib/cms/seed.json" with { type: "json" };
const quote = (value) =>
  value === null ? "NULL" : "'" + String(value).replaceAll("'", "''") + "'";
export function importSql(input = records) {
  return (
    input
      .map((r) => {
        const rev = crypto.randomUUID(),
          now = new Date().toISOString();
        const values = [
          r.id,
          r.type,
          r.slug,
          JSON.stringify(r.data),
          rev,
          r.private ? null : JSON.stringify(r.data),
          r.private ? null : rev,
          r.private ? null : now,
          now,
          r.sortOrder || 0,
          r.sortOrder || 0,
        ];
        return (
          "INSERT INTO cms_records (id,type,slug,data,revision,published_data,published_revision,published_at,updated_at,sort_order,published_order) VALUES (" +
          values.map(quote).join(",") +
          ") ON CONFLICT(id) DO NOTHING;"
        );
      })
      .join("\n") + "\n"
  );
}
if (process.argv[2]) {
  fs.writeFileSync(process.argv[2], importSql());
  console.log(`Prepared ${records.length} idempotent imports.`);
}

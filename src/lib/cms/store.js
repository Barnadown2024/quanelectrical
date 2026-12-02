import { validateRecord } from "./schema.js";
import { mediaIds } from "./render.js";
const conflict = () => {
  const e = new Error(
    "This item has changed in another session. Reload before saving.",
  );
  e.status = 409;
  return e;
};
function decode(row, admin) {
  if (!row || (!admin && (!row.published_data || row.archived))) return null;
  return {
    id: row.id,
    type: row.type,
    slug: row.slug,
    data: JSON.parse(admin ? row.data : row.published_data),
    revision: admin ? row.revision : row.published_revision,
    publishedRevision: row.published_revision,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    sortOrder: admin ? row.sort_order : row.published_order,
    archived: !!row.archived,
    ...(admin
      ? {
          publishedData: row.published_data
            ? JSON.parse(row.published_data)
            : null,
        }
      : {}),
  };
}
export async function getRecord(db, id, { admin = false } = {}) {
  return decode(
    await db.prepare("SELECT * FROM cms_records WHERE id = ?").bind(id).first(),
    admin,
  );
}
export async function listRecords(db, { type, admin = false } = {}) {
  const query = `SELECT * FROM cms_records ${type ? "WHERE type = ?" : ""} ORDER BY sort_order, slug`;
  const q = db.prepare(query);
  const { results } = await (type ? q.bind(type) : q).all();
  return results
    .map((r) => decode(r, admin))
    .filter(Boolean)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
}
export async function saveRecord(db, input) {
  const doc = validateRecord(input);
  const revision = crypto.randomUUID(),
    now = new Date().toISOString();
  const result = input.revision
    ? await db
        .prepare(
          "UPDATE cms_records SET data = ?, revision = ?, updated_at = ?, sort_order = ? WHERE id = ? AND revision = ? RETURNING *",
        )
        .bind(
          JSON.stringify(doc.data),
          revision,
          now,
          doc.sortOrder,
          doc.id,
          input.revision,
        )
        .first()
    : await db
        .prepare(
          "INSERT INTO cms_records (id,type,slug,data,revision,updated_at,sort_order) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING *",
        )
        .bind(
          doc.id,
          doc.type,
          doc.slug,
          JSON.stringify(doc.data),
          revision,
          now,
          doc.sortOrder,
        )
        .first();
  if (!result) throw conflict();
  return decode(result, true);
}
export async function publishRecord(db, id, expected) {
  const doc = await getRecord(db, id, { admin: true });
  if (!doc || doc.revision !== expected) throw conflict();
  validateRecord(doc);
  if (doc.type === "project" && !doc.data.photos?.length)
    throw new Error("Add at least one photograph before publishing.");
  for (const mediaId of mediaIds(doc.data)) {
    if (
      !(await db
        .prepare("SELECT id FROM cms_media WHERE id = ?")
        .bind(mediaId)
        .first())
    )
      throw new Error(
        "A photograph is missing. Upload it again before publishing.",
      );
  }
  const revision = crypto.randomUUID(),
    now = new Date().toISOString();
  const r = await db
    .prepare(
      "UPDATE cms_records SET published_data = data, published_order = sort_order, published_revision = ?, published_at = ?, revision = ?, archived = 0, updated_at = ? WHERE id = ? AND revision = ? RETURNING *",
    )
    .bind(revision, now, revision, now, id, expected)
    .first();
  if (!r) throw conflict();
  return decode(r, true);
}
export async function archiveRecord(db, id, expected, archived) {
  if (!/^(service|project|faq|review):/.test(id))
    throw new Error("Core pages cannot be archived.");
  const revision = crypto.randomUUID();
  const r = await db
    .prepare(
      "UPDATE cms_records SET archived = ?, revision = ?, updated_at = ? WHERE id = ? AND revision = ? RETURNING *",
    )
    .bind(archived ? 1 : 0, revision, new Date().toISOString(), id, expected)
    .first();
  if (!r) throw conflict();
  return decode(r, true);
}
export async function importRecords(db, records) {
  for (const record of records) {
    const doc = validateRecord(record),
      revision = crypto.randomUUID(),
      now = new Date().toISOString();
    await db
      .prepare(
        "INSERT INTO cms_records (id,type,slug,data,revision,published_data,published_revision,published_at,updated_at,sort_order,published_order) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
      )
      .bind(
        doc.id,
        doc.type,
        doc.slug,
        JSON.stringify(doc.data),
        revision,
        record.private ? null : JSON.stringify(doc.data),
        record.private ? null : revision,
        record.private ? null : now,
        now,
        doc.sortOrder,
        doc.sortOrder,
      )
      .run();
  }
}
export async function mediaIsPublished(db, id) {
  const records = await listRecords(db);
  return records.some((r) => mediaIds(r.data).includes(id));
}

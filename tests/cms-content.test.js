import test from "node:test";
import assert from "node:assert/strict";
import { database } from "./helpers/d1.js";
import {
  saveRecord,
  publishRecord,
  getRecord,
  listRecords,
  archiveRecord,
  importRecords,
} from "../src/lib/cms/store.js";
import { renderBody, safeUrl } from "../src/lib/cms/render.js";
const input = {
  id: "project:kitchen",
  type: "project",
  slug: "kitchen",
  data: {
    title: "Kitchen lights",
    body: "New lights",
    photos: [{ src: "/uploads/about.png", caption: "After", alt: "Kitchen" }],
  },
  revision: null,
};
test("draft edits remain private until a revision-checked publish; archives are recoverable", async () => {
  const db = database();
  let saved = await saveRecord(db, input);
  assert.equal(await getRecord(db, input.id), null);
  await publishRecord(db, input.id, saved.revision);
  const first = await getRecord(db, input.id);
  assert.equal(first.data.title, "Kitchen lights");
  saved = await saveRecord(db, {
    ...input,
    revision: (await getRecord(db, input.id, { admin: true })).revision,
    data: { ...input.data, title: "Private change" },
  });
  assert.equal((await getRecord(db, input.id)).data.title, "Kitchen lights");
  await assert.rejects(
    () => publishRecord(db, input.id, first.revision),
    /changed/,
  );
  await publishRecord(db, input.id, saved.revision);
  assert.equal((await getRecord(db, input.id)).data.title, "Private change");
  let current = await getRecord(db, input.id, { admin: true });
  await archiveRecord(db, input.id, current.revision, true);
  assert.equal((await listRecords(db, { type: "project" })).length, 0);
  current = await getRecord(db, input.id, { admin: true });
  await archiveRecord(db, input.id, current.revision, false);
  assert.equal((await getRecord(db, input.id)).data.title, "Private change");
});
test("stale saves cannot overwrite a newer editor and import reruns preserve authored content", async () => {
  const db = database();
  await importRecords(db, [input]);
  let current = await getRecord(db, input.id, { admin: true });
  await saveRecord(db, {
    ...input,
    revision: current.revision,
    data: { ...input.data, title: "Owner edit" },
  });
  await assert.rejects(
    () => saveRecord(db, { ...input, revision: current.revision }),
    /changed/,
  );
  await importRecords(db, [input]);
  assert.equal(
    (await getRecord(db, input.id, { admin: true })).data.title,
    "Owner edit",
  );
});
test("Markdown does not execute HTML or unsafe links and local traversal URLs are rejected", () => {
  const html = renderBody(
    "<script>alert(1)</script>\n\n[bad](javascript:alert(1))\n\n**Safe**",
  );
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(html.includes("<strong>Safe</strong>"));
  assert.equal(safeUrl("//evil.test/a"), "");
  assert.equal(safeUrl("/uploads/../private"), "");
  assert.equal(safeUrl("/uploads/about.png"), "/uploads/about.png");
});
test("changing draft display order cannot reorder the public website before publishing", async () => {
  const db = database();
  await importRecords(db, [{ ...input, sortOrder: 4 }]);
  const before = await getRecord(db, input.id, { admin: true });
  await saveRecord(db, { ...input, revision: before.revision, sortOrder: 1 });
  assert.equal((await getRecord(db, input.id)).sortOrder, 4);
  assert.equal((await getRecord(db, input.id, { admin: true })).sortOrder, 1);
});
test("a save response returns its own revision even if another editor saves immediately after the write", async () => {
  const real = database();
  const first = await saveRecord(real, input);
  let intervened = false;
  const wrap = (query, values = []) => ({
    bind(...v) {
      return wrap(query, v);
    },
    async run() {
      const result = await real
        .prepare(query)
        .bind(...values)
        .run();
      if (query.startsWith("UPDATE cms_records SET data") && !intervened) {
        intervened = true;
        const row = await getRecord(real, input.id, { admin: true });
        await saveRecord(real, {
          ...input,
          revision: row.revision,
          data: { ...input.data, title: "Other editor private draft" },
        });
      }
      return result;
    },
    async first() {
      const result = await real
        .prepare(query)
        .bind(...values)
        .first();
      if (query.startsWith("UPDATE cms_records SET data") && !intervened) {
        intervened = true;
        const row = await getRecord(real, input.id, { admin: true });
        await saveRecord(real, {
          ...input,
          revision: row.revision,
          data: { ...input.data, title: "Other editor private draft" },
        });
      }
      return result;
    },
    all: () =>
      real
        .prepare(query)
        .bind(...values)
        .all(),
  });
  const racing = { prepare: wrap };
  const saved = await saveRecord(racing, {
    ...input,
    revision: first.revision,
    data: { ...input.data, title: "My approved edit" },
  });
  assert.equal(saved.data.title, "My approved edit");
  if (intervened)
    await assert.rejects(
      () => publishRecord(real, saved.id, saved.revision),
      /changed/,
    );
});

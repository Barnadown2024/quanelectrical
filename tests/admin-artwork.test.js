import test from "node:test";
import assert from "node:assert/strict";
import { socialSize, artworkLines } from "../src/scripts/admin/artwork.js";
test("export formats use the exact square, portrait and Story pixel sizes", () => {
  assert.deepEqual(socialSize("square"), [1080, 1080]);
  assert.deepEqual(socialSize("portrait"), [1080, 1350]);
  assert.deepEqual(socialSize("story"), [1080, 1920]);
  assert.throws(() => socialSize("unknown"), /format/i);
});
test("long unbroken titles stay inside the artwork text area and end visibly when truncated", () => {
  const ctx = { measureText: (t) => ({ width: t.length * 10 }) };
  const lines = artworkLines(ctx, "A".repeat(250), 100, 3);
  assert.equal(lines.length, 3);
  assert.ok(lines.every((l) => ctx.measureText(l).width <= 100));
  assert.ok(lines.at(-1).endsWith("…"));
});

test("changing selection while PNG encoding is pending cancels the download", async () => {
  const { checkedExport } = await import("../src/scripts/admin/artwork.js");
  let current = true,
    finish;
  const encoding = new Promise((resolve) => (finish = resolve));
  const pending = checkedExport({
    verify: async () => {},
    isCurrent: () => current,
    encode: () => encoding,
  });
  await Promise.resolve();
  current = false;
  finish(new Blob(["png"]));
  await assert.rejects(pending, /selection changed/i);
});
test("an export failure propagates instead of being reported as a successful download", async () => {
  const { checkedExport } = await import("../src/scripts/admin/artwork.js");
  await assert.rejects(
    () =>
      checkedExport({
        verify: async () => {
          throw Error("Published version changed");
        },
        isCurrent: () => true,
        encode: async () => new Blob(["png"]),
      }),
    /Published version changed/,
  );
});

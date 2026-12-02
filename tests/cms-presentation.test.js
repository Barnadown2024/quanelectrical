import test from "node:test";
import assert from "node:assert/strict";
import { projectBody } from "../src/lib/cms/render.js";
import { contactSuccessMessage } from "../src/lib/cms/messages.js";
import { coverCrop } from "../src/lib/cms/export.js";
test("project brief and work stay visible alongside the main description", () => {
  const html = projectBody({
    body: "Existing main text",
    problem: "Edited brief",
    solution: "Edited work",
  });
  for (const text of ["Existing main text", "Edited brief", "Edited work"])
    assert.ok(html.includes(text));
});
test("the configured contact confirmation takes precedence over the fixed endpoint message", () => {
  assert.equal(
    contactSuccessMessage("We will reply tomorrow.", "Fixed API message"),
    "We will reply tomorrow.",
  );
  assert.equal(contactSuccessMessage("", "Received"), "Received");
});
test("portrait export crops the source to the photograph panel rather than painting over captions", () => {
  assert.deepEqual(coverCrop(1080, 1440, 1080, 810), [0, 315, 1080, 810]);
  assert.deepEqual(coverCrop(1920, 1080, 1080, 810), [240, 0, 1440, 1080]);
});

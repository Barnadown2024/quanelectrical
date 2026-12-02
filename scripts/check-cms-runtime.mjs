import assert from "node:assert/strict";
const base = process.env.TEST_BASE_URL || "http://localhost:4321";
for (const path of [
  "/",
  "/about/",
  "/services/",
  "/services/periodic-inspections/",
  "/projects/",
  "/projects/barber-shop-kilkenny/",
  "/faqs/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/admin/",
]) {
  const res = await fetch(base + path);
  assert.equal(res.status, 200, path);
  const html = await res.text();
  assert.ok(html.includes("Quan Electrical"), path);
  assert.ok(!html.includes("The website is temporarily unavailable"), path);
  if (path === "/admin/") assert.match(html, /one-time sign-in code/);
  console.log("200", path);
}
assert.equal((await fetch(base + "/projects/does-not-exist/")).status, 404);
assert.equal((await fetch(base + "/api/auth")).status, 410);
assert.equal((await fetch(base + "/api/owner/drafts")).status, 410);
const noAuth = await fetch(base + "/api/admin/records");
assert.ok([401, 503].includes(noAuth.status));
const preview = await fetch(base + "/?preview=page:home");
assert.ok([401, 503].includes(preview.status));
const sitemap = await (await fetch(base + "/sitemap.xml")).text();
assert.ok(sitemap.includes("/projects/barber-shop-kilkenny/"));
assert.ok(!sitemap.includes("/admin"));
assert.ok(!sitemap.includes("preview"));
console.log("Privacy, removed OAuth, 404 and sitemap checks passed.");

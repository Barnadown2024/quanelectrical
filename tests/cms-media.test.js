import { PhotonImage } from "@cf-wasm/photon";
import test from "node:test";
import assert from "node:assert/strict";
import { database } from "./helpers/d1.js";
import { requestCode, verifyCode } from "../src/lib/cms/auth.js";
import { uploadMedia, readMedia } from "../src/lib/cms/media.js";
import { saveRecord, publishRecord } from "../src/lib/cms/store.js";
test("new images are private until referenced by a published document; fake images are rejected", async () => {
  const objects = new Map();
  const env = {
    DB: database(),
    ADMIN_EMAILS: "owner@example.com",
    ADMIN_AUTH_SECRET: "fixture-secret",
    MAILER: {
      async fetch() {
        return Response.json({ success: true });
      },
    },
    RESEND_API_KEY: "fixture",
    EMAIL_FROM: "site@example.com",
    MEDIA: {
      async put(k, v) {
        objects.set(k, v);
      },
      async get(k) {
        const body = objects.get(k);
        return body ? { body, httpEtag: '"fixture"' } : null;
      },
    },
  };
  const req = (body, cookie) =>
    new Request("https://quan.test/api/admin/media", {
      method: "POST",
      headers: {
        Origin: "https://quan.test",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body,
    });
  let code;
  let res = await requestCode(
    new Request("https://quan.test/api/admin/request-code", {
      method: "POST",
      headers: { Origin: "https://quan.test" },
      body: JSON.stringify({ email: "owner@example.com" }),
    }),
    env,
    async (_e, _m, c) => (code = c),
  );
  const { challenge } = await res.json();
  res = await verifyCode(
    new Request("https://quan.test/api/admin/verify-code", {
      method: "POST",
      headers: { Origin: "https://quan.test" },
      body: JSON.stringify({ challenge, code }),
    }),
    env,
  );
  const cookie = res.headers.get("set-cookie");
  let form = new FormData();
  form.append(
    "file",
    new File(["<script>bad</script>"], "fake.png", { type: "image/png" }),
  );
  assert.equal((await uploadMedia(req(form, cookie), env)).status, 400);
  form = new FormData();
  form.append(
    "file",
    new File(
      [new PhotonImage(new Uint8Array([255, 0, 0, 255]), 1, 1).get_bytes()],
      "real.png",
      { type: "image/png" },
    ),
  );
  assert.equal((await uploadMedia(req(form), env)).status, 401);
  res = await uploadMedia(req(form, cookie), env);
  assert.equal(res.status, 200);
  const { id, url } = await res.json();
  assert.equal(
    (await readMedia(new Request("https://quan.test" + url), env, id)).status,
    404,
  );
  assert.equal(
    (
      await readMedia(
        new Request("https://quan.test" + url, { headers: { Cookie: cookie } }),
        env,
        id,
      )
    ).status,
    200,
  );
  const saved = await saveRecord(env.DB, {
    id: "project:kitchen",
    type: "project",
    slug: "kitchen",
    data: { title: "Kitchen", photos: [{ src: url }] },
  });
  await publishRecord(env.DB, saved.id, saved.revision);
  const publicImage = await readMedia(
    new Request("https://quan.test" + url),
    env,
    id,
  );
  assert.equal(publicImage.status, 200);
  assert.equal(publicImage.headers.get("content-type"), "image/jpeg");
});
test("the server rejects signature-only fake JPEGs and strips photo metadata before storage", async () => {
  const { sanitizeImage } = await import("../src/lib/cms/image.js");
  const { PhotonImage } = await import("@cf-wasm/photon");
  assert.throws(() =>
    sanitizeImage(
      new Uint8Array([
        255, 216, 255, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
      ]),
    ),
  );
  const image = new PhotonImage(new Uint8Array([255, 0, 0, 255]), 1, 1);
  const jpeg = image.get_bytes_jpeg(85);
  image.free();
  const payload = new TextEncoder().encode("Exif\0\0PRIVATE-GPS-LOCATION");
  const segment = new Uint8Array(payload.length + 4);
  segment.set([
    255,
    225,
    (payload.length + 2) >> 8,
    (payload.length + 2) & 255,
  ]);
  segment.set(payload, 4);
  const original = new Uint8Array(jpeg.length + segment.length);
  original.set(jpeg.slice(0, 2));
  original.set(segment, 2);
  original.set(jpeg.slice(2), segment.length + 2);
  const output = sanitizeImage(original);
  assert.ok(output.length > 100);
  assert.ok(!new TextDecoder().decode(output).includes("PRIVATE-GPS-LOCATION"));
});

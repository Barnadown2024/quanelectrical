import test from "node:test";
import assert from "node:assert/strict";
import { database } from "./helpers/d1.js";
import {
  requestCode,
  verifyCode,
  requireAdmin,
  logout,
} from "../src/lib/cms/auth.js";
const env = () => ({
  DB: database(),
  ADMIN_EMAILS: "owner@example.com,second@example.com",
  ADMIN_AUTH_SECRET: "a-long-random-secret-for-testing-only",
  MAILER: {
    async fetch() {
      return Response.json({ success: true });
    },
  },
  RESEND_API_KEY: "fixture",
  EMAIL_FROM: "site@example.com",
});
const request = (path, body, cookie) =>
  new Request("https://quan.test" + path, {
    method: "POST",
    headers: {
      Origin: "https://quan.test",
      "Content-Type": "application/json",
      "CF-Connecting-IP": "192.0.2.1",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
test("email codes create cookie sessions once; signout revokes and unknown emails gain no access", async () => {
  const e = env();
  let code;
  const send = async (_env, _email, value) => {
    code = value;
  };
  const res = await requestCode(
    request("/api/admin/request-code", { email: "OWNER@example.com" }),
    e,
    send,
  );
  const { challenge } = await res.json();
  assert.match(code, /^\d{8}$/);
  let login = await verifyCode(
    request("/api/admin/verify-code", { challenge, code }),
    e,
  );
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.equal(
    await requireAdmin(
      new Request("https://quan.test/api/admin/records", {
        headers: { Cookie: cookie },
      }),
      e,
    ),
    null,
  );
  assert.equal(
    (
      await verifyCode(
        request("/api/admin/verify-code", { challenge, code }),
        e,
      )
    ).status,
    401,
  );
  await logout(request("/api/admin/logout", {}, cookie), e);
  assert.equal(
    (
      await requireAdmin(
        new Request("https://quan.test/api/admin/records", {
          headers: { Cookie: cookie },
        }),
        e,
      )
    ).status,
    401,
  );
  let sent = false;
  await requestCode(
    request("/api/admin/request-code", { email: "intruder@example.com" }),
    e,
    async () => {
      sent = true;
    },
  );
  assert.equal(sent, false);
});
test("wrong origins, expired codes and repeated guesses cannot create a session", async () => {
  const e = env();
  assert.equal(
    (
      await requestCode(
        new Request("https://quan.test/api/admin/request-code", {
          method: "POST",
          body: "{}",
        }),
        e,
      )
    ).status,
    403,
  );
  let code;
  let result = await requestCode(
    request("/api/admin/request-code", { email: "second@example.com" }),
    e,
    async (_e, _m, c) => {
      code = c;
    },
  );
  let { challenge } = await result.json();
  for (let i = 0; i < 5; i++)
    assert.equal(
      (
        await verifyCode(
          request("/api/admin/verify-code", { challenge, code: "wrong" }),
          e,
        )
      ).status,
      401,
    );
  assert.equal(
    (
      await verifyCode(
        request("/api/admin/verify-code", { challenge, code }),
        e,
      )
    ).status,
    401,
  );
  result = await requestCode(
    request("/api/admin/request-code", { email: "second@example.com" }),
    e,
    async (_e, _m, c) => {
      code = c;
    },
  );
  ({ challenge } = await result.json());
  await e.DB.prepare("UPDATE cms_challenges SET expires_at = 0 WHERE id = ?")
    .bind(challenge)
    .run();
  assert.equal(
    (
      await verifyCode(
        request("/api/admin/verify-code", { challenge, code }),
        e,
      )
    ).status,
    401,
  );
});
test("send limits and missing configuration fail closed", async () => {
  const e = env();
  for (let i = 0; i < 3; i++)
    assert.equal(
      (
        await requestCode(
          request("/api/admin/request-code", { email: "owner@example.com" }),
          e,
          async () => {},
        )
      ).status,
      200,
    );
  assert.equal(
    (
      await requestCode(
        request("/api/admin/request-code", { email: "owner@example.com" }),
        e,
        async () => {},
      )
    ).status,
    429,
  );
  delete e.ADMIN_EMAILS;
  assert.equal(
    (
      await requestCode(
        request("/api/admin/request-code", { email: "owner@example.com" }),
        e,
        async () => {},
      )
    ).status,
    503,
  );
});

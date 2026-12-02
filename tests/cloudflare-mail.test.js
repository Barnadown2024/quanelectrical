import test from "node:test";
import assert from "node:assert/strict";
import mailer from "../workers/mailer/index.js";
import { sendMail } from "../src/lib/cms/mail.js";
test("website mail uses the private Cloudflare service and cannot fall back to Resend", async () => {
  let request;
  await sendMail(
    {
      MAILER: {
        async fetch(req) {
          request = req;
          return Response.json({ success: true });
        },
      },
      RESEND_API_KEY: "obsolete",
    },
    {
      to: "info@quanelectrical.com",
      subject: "Website alert",
      text: "An enquiry",
    },
  );
  assert.equal(new URL(request.url).pathname, "/send");
  assert.deepEqual(await request.json(), {
    to: "info@quanelectrical.com",
    subject: "Website alert",
    text: "An enquiry",
  });
  await assert.rejects(
    () =>
      sendMail(
        { RESEND_API_KEY: "obsolete" },
        { to: "info@quanelectrical.com", subject: "Alert", text: "Text" },
      ),
    /Cloudflare/,
  );
});
test("mail Worker restricts recipients and sends the expected message through the native binding", async () => {
  let sent;
  const env = {
    EMAIL: {
      async send(message) {
        sent = message;
        return { messageId: "cf-message" };
      },
    },
  };
  const request = (body) =>
    new Request("https://mailer.internal/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  assert.equal(
    (
      await mailer.fetch(
        request({ to: "someone@example.com", subject: "Bad", text: "Text" }),
        env,
      )
    ).status,
    403,
  );
  assert.equal(sent, undefined);
  const response = await mailer.fetch(
    request({
      to: "diarmuidj.keane@gmail.com",
      subject: "Sign in",
      text: "Your code is 12345678.",
    }),
    env,
  );
  assert.equal(response.status, 200);
  assert.equal(sent.from.email, "noreply@notify.quanelectrical.com");
  assert.equal(sent.to, "diarmuidj.keane@gmail.com");
  assert.equal(sent.text, "Your code is 12345678.");
});
test("enquiries notify through Cloudflare even with no Resend settings", async () => {
  const { database } = await import("./helpers/d1.js");
  const { onRequestPost } = await import("../functions/api/contact.js");
  const DB = database();
  DB.exec(
    "CREATE TABLE contact_submissions (id INTEGER PRIMARY KEY,name TEXT,email TEXT,phone TEXT,message TEXT,created_at TEXT)",
  );
  let notified;
  const response = await onRequestPost({
    env: {
      DB,
      NOTIFICATION_EMAIL: "info@quanelectrical.com",
      MAILER: {
        async fetch(request) {
          notified = await request.json();
          return Response.json({ success: true });
        },
      },
    },
    request: new Request("https://quan.test/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test enquiry",
        email: "customer@example.com",
        message: "Please call me.",
      }),
    }),
  });
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.notificationSent, true);
  assert.equal(notified.to, "info@quanelectrical.com");
  assert.ok(notified.text.includes("Please call me."));
  assert.equal(
    (await DB.prepare("SELECT COUNT(*) AS n FROM contact_submissions").first())
      .n,
    1,
  );
});

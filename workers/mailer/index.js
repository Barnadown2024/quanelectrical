const allowed = new Set([
  "info@quanelectrical.com",
  "diarmuidj.keane@gmail.com",
]);
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export default {
  async fetch(request, env) {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/send")
      return json({ error: "Not found." }, 404);
    try {
      const raw = await request.text();
      if (raw.length > 100000)
        return json({ error: "Message too large." }, 413);
      const input = JSON.parse(raw);
      const to = String(input.to || "")
        .trim()
        .toLowerCase();
      if (!allowed.has(to))
        return json({ error: "Recipient not authorised." }, 403);
      const subject = String(input.subject || "")
          .replace(/[\r\n]/g, " ")
          .slice(0, 200),
        text = String(input.text || "").slice(0, 50000);
      if (!subject || !text)
        return json({ error: "Message is required." }, 400);
      const message = {
        from: {
          email: "noreply@notify.quanelectrical.com",
          name: "Quan Electrical",
        },
        to,
        subject,
        text,
      };
      if (
        input.replyTo &&
        /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(input.replyTo) &&
        input.replyTo.length < 255
      )
        message.replyTo = input.replyTo;
      await env.EMAIL.send(message);
      return json({ success: true });
    } catch (error) {
      console.error(
        "Cloudflare website mail failed",
        String(error.code || "DELIVERY_ERROR").slice(0, 100),
      );
      return json({ error: "Cloudflare email delivery is unavailable." }, 503);
    }
  },
};

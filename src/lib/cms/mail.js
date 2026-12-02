/** Internal Cloudflare service binding; no external provider or token fallback. */
export async function sendMail(env, message) {
  if (!env.MAILER?.fetch)
    throw new Error("Cloudflare email is awaiting setup.");
  const response = await env.MAILER.fetch(
    new Request("https://mailer.internal/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    }),
  );
  if (!response.ok)
    throw new Error("Cloudflare email delivery is unavailable.");
}

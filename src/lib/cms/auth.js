export const json = (data, status = 200, extra = {}) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
export function sameOrigin(request) {
  return request.headers.get("Origin") === new URL(request.url).origin;
}
const originDenied = () =>
  json(
    {
      error:
        "This request could not be verified. Reload the admin and try again.",
    },
    403,
  );
const digest = async (text) => {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(bytes)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
};
async function hash(env, value) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.ADMIN_AUTH_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(bytes)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
}
const admins = (env) =>
  (env.ADMIN_EMAILS || "")
    .split(/[\s,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
const configured = (env) =>
  env.DB && env.ADMIN_AUTH_SECRET && admins(env).length;
function randomToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
}
function randomCode() {
  let n;
  do {
    n = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (n >= 4200000000);
  return String(n % 100000000).padStart(8, "0");
}
async function limit(env, key, max, seconds) {
  const now = Date.now();
  const row = await env.DB.prepare(
    "INSERT INTO cms_limits (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count = CASE WHEN expires_at < ? THEN 1 ELSE count + 1 END, expires_at = CASE WHEN expires_at < ? THEN ? ELSE expires_at END RETURNING count",
  )
    .bind(key, now + seconds * 1000, now, now, now + seconds * 1000)
    .first();
  return row.count <= max;
}
const ipKey = async (request, env, purpose) =>
  hash(
    env,
    purpose + ":" + (request.headers.get("CF-Connecting-IP") || "unknown"),
  );
export async function sendCode(env, email, code) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: "Your Quan Electrical admin sign-in code",
      text: `Your sign-in code is ${code}. It expires in 10 minutes and can be used once. If you did not request this, ignore this email.`,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    console.error(
      "Admin sign-in email rejected",
      response.status,
      String(detail.name || "").slice(0, 100),
      String(detail.message || "").slice(0, 500),
    );
    throw new Error("Email delivery is unavailable. Try again shortly.");
  }
}
export async function requestCode(request, env, send = sendCode) {
  if (!sameOrigin(request)) return originDenied();
  if (!configured(env) || !env.RESEND_API_KEY || !env.EMAIL_FROM)
    return json(
      { error: "Admin sign-in is awaiting its one-time email setup." },
      503,
    );
  try {
    const input = await request.json();
    const email = String(input.email || "")
        .trim()
        .toLowerCase()
        .slice(0, 254),
      emailHash = await hash(env, "email:" + email),
      challenge = crypto.randomUUID();
    const ipAllowed = await limit(
      env,
      await ipKey(request, env, "send"),
      10,
      600,
    );
    const addressAllowed = await limit(env, "send:" + emailHash, 3, 600);
    if (!ipAllowed || !addressAllowed)
      return json(
        { error: "Too many code requests. Wait 10 minutes and try again." },
        429,
      );
    if (admins(env).includes(email)) {
      const code = randomCode();
      await env.DB.prepare(
        "INSERT INTO cms_challenges (id,email_hash,code_hash,expires_at) VALUES (?,?,?,?)",
      )
        .bind(
          challenge,
          emailHash,
          await hash(env, challenge + ":" + code),
          Date.now() + 600000,
        )
        .run();
      try {
        await send(env, email, code);
      } catch {
        await env.DB.prepare("DELETE FROM cms_challenges WHERE id = ?")
          .bind(challenge)
          .run();
        return json(
          {
            error:
              "The sign-in email could not be delivered. Try again shortly.",
          },
          503,
        );
      }
    }
    await env.DB.batch([
      env.DB.prepare("DELETE FROM cms_challenges WHERE expires_at < ?").bind(
        Date.now() - 86400000,
      ),
      env.DB.prepare("DELETE FROM cms_sessions WHERE expires_at < ?").bind(
        Date.now(),
      ),
      env.DB.prepare("DELETE FROM cms_limits WHERE expires_at < ?").bind(
        Date.now() - 86400000,
      ),
    ]);
    return json({
      challenge,
      message: "If this email is authorised, a sign-in code has been sent.",
    });
  } catch {
    return json({ error: "The sign-in request could not be completed." }, 400);
  }
}
export async function verifyCode(request, env) {
  if (!sameOrigin(request)) return originDenied();
  if (!configured(env))
    return json({ error: "Admin sign-in is not configured." }, 503);
  try {
    if (!(await limit(env, await ipKey(request, env, "verify"), 30, 600)))
      return json(
        { error: "Too many attempts. Wait 10 minutes and request a new code." },
        429,
      );
    const { challenge, code } = await request.json();
    if (
      typeof challenge !== "string" ||
      challenge.length > 100 ||
      typeof code !== "string" ||
      code.length > 30
    )
      return json({ error: "Invalid or expired code." }, 401);
    const row = await env.DB.prepare(
      "UPDATE cms_challenges SET attempts = attempts + 1 WHERE id = ? AND expires_at > ? AND used = 0 AND attempts < 5 RETURNING *",
    )
      .bind(challenge, Date.now())
      .first();
    const codeHash = await hash(env, challenge + ":" + code);
    if (!row || row.code_hash !== codeHash)
      return json(
        { error: "Invalid or expired code. Request a new code if needed." },
        401,
      );
    const authorised = await Promise.all(
      admins(env).map((a) => hash(env, "email:" + a)),
    );
    if (!authorised.includes(row.email_hash))
      return json({ error: "Invalid or expired code." }, 401);
    const claimed = await env.DB.prepare(
      "UPDATE cms_challenges SET used = 1 WHERE id = ? AND used = 0",
    )
      .bind(challenge)
      .run();
    if (!claimed.meta.changes)
      return json({ error: "This code has already been used." }, 401);
    const token = randomToken();
    await env.DB.prepare(
      "INSERT INTO cms_sessions (token_hash,email_hash,expires_at) VALUES (?,?,?)",
    )
      .bind(await digest(token), row.email_hash, Date.now() + 43200000)
      .run();
    return json({ authenticated: true }, 200, {
      "Set-Cookie": `quan_admin=${token}; Path=/; Max-Age=43200; Secure; HttpOnly; SameSite=Lax`,
    });
  } catch {
    return json(
      { error: "Sign-in could not be completed. Request a new code." },
      503,
    );
  }
}
export async function requireAdmin(request, env) {
  if (
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    !sameOrigin(request)
  )
    return originDenied();
  if (!configured(env))
    return json({ error: "Admin sign-in is awaiting setup." }, 503);
  const token = /(?:^|;\s*)quan_admin=([a-f0-9]{64})(?:;|$)/.exec(
    request.headers.get("Cookie") || "",
  )?.[1];
  if (!token) return json({ error: "Sign in to manage the website." }, 401);
  const session = await env.DB.prepare(
    "SELECT * FROM cms_sessions WHERE token_hash = ? AND expires_at > ?",
  )
    .bind(await digest(token), Date.now())
    .first();
  if (!session)
    return json(
      { error: "Your session has ended. Please sign in again." },
      401,
    );
  const authorised = await Promise.all(
    admins(env).map((a) => hash(env, "email:" + a)),
  );
  return authorised.includes(session.email_hash)
    ? null
    : json({ error: "This account is no longer authorised." }, 401);
}
export async function logout(request, env) {
  if (!sameOrigin(request)) return originDenied();
  const token = /(?:^|;\s*)quan_admin=([a-f0-9]{64})/.exec(
    request.headers.get("Cookie") || "",
  )?.[1];
  if (token && env.DB)
    await env.DB.prepare("DELETE FROM cms_sessions WHERE token_hash = ?")
      .bind(await digest(token))
      .run();
  return json({ authenticated: false }, 200, {
    "Set-Cookie":
      "quan_admin=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax",
  });
}

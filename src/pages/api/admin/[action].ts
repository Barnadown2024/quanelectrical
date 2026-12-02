import {
  requestCode,
  verifyCode,
  requireAdmin,
  logout,
  json,
} from "../../../lib/cms/auth.js";
import {
  listRecords,
  getRecord,
  saveRecord,
  publishRecord,
  archiveRecord,
} from "../../../lib/cms/store.js";
import { uploadMedia } from "../../../lib/cms/media.js";
export const prerender = false;
export async function ALL({ request, locals, params }) {
  const env = locals.runtime.env,
    action = params.action;
  try {
    if (request.method === "POST" && action === "request-code")
      return requestCode(request, env);
    if (request.method === "POST" && action === "verify-code")
      return verifyCode(request, env);
    if (request.method === "POST" && action === "logout")
      return logout(request, env);
    const denied = await requireAdmin(request, env);
    if (denied) return denied;
    if (action === "session" && request.method === "GET")
      return json({ authenticated: true });
    if (action === "media" && request.method === "POST")
      return uploadMedia(request, env);
    if (action === "records" && request.method === "GET") {
      const id = new URL(request.url).searchParams.get("id");
      return json(
        id
          ? { record: await getRecord(env.DB, id, { admin: true }) }
          : { records: await listRecords(env.DB, { admin: true }) },
      );
    }
    if (
      request.method === "POST" &&
      ["save", "publish", "archive"].includes(action)
    ) {
      if (Number(request.headers.get("Content-Length") || 0) > 500000)
        return json({ error: "This document is too large." }, 413);
      const text = await request.text();
      if (text.length > 500000)
        return json({ error: "This document is too large." }, 413);
      const input = JSON.parse(text);
      const record =
        action === "save"
          ? await saveRecord(env.DB, input)
          : action === "publish"
            ? await publishRecord(env.DB, input.id, input.revision)
            : await archiveRecord(
                env.DB,
                input.id,
                input.revision,
                !!input.archived,
              );
      return json({ record });
    }
    return json({ error: "Not found." }, 404);
  } catch (error) {
    return json(
      {
        error:
          error.status === 409
            ? error.message
            : error.message?.includes("SQL")
              ? "The website store is unavailable."
              : error.message || "The request failed.",
      },
      error.status || 400,
    );
  }
}

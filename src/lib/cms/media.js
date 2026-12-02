import { sanitizeImage } from "./image.js";
import { requireAdmin, json } from "./auth.js";
import { mediaIsPublished } from "./store.js";
export function imageType(bytes) {
  if (bytes.length < 16) return "";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v))
    return "image/png";
  const ascii = new TextDecoder("ascii");
  if (
    ascii.decode(bytes.slice(0, 4)) === "RIFF" &&
    ascii.decode(bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return "";
}
export async function uploadMedia(request, env) {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  if (!env.MEDIA)
    return json({ error: "Photo storage is awaiting setup." }, 503);
  if (Number(request.headers.get("Content-Length") || 0) > 3100000)
    return json({ error: "Use a photograph smaller than 3 MB." }, 413);
  try {
    const form = await request.formData(),
      file = form.get("file");
    if (!file || typeof file === "string" || file.size > 3000000)
      return json(
        { error: "Use a JPEG, PNG or WebP photograph smaller than 3 MB." },
        400,
      );
    const bytes = new Uint8Array(await file.arrayBuffer()),
      type = imageType(bytes);
    if (!type || file.type !== type)
      return json({ error: "The file is not a supported photograph." }, 400);
    let clean;
    try {
      clean = sanitizeImage(bytes);
    } catch (error) {
      return json({ error: error.message }, 400);
    }
    const id = crypto.randomUUID(),
      key = `photos/${id}`;
    await env.MEDIA.put(key, clean, {
      httpMetadata: { contentType: "image/jpeg" },
    });
    await env.DB.prepare(
      "INSERT INTO cms_media (id,object_key,content_type,size,created_at) VALUES (?,?,?,?,?)",
    )
      .bind(id, key, "image/jpeg", clean.length, new Date().toISOString())
      .run();
    return json({ id, url: `/media/${id}` });
  } catch {
    return json(
      { error: "The photograph could not be uploaded. Try again." },
      503,
    );
  }
}
export async function readMedia(request, env, id) {
  if (!/^[a-f0-9-]{36}$/.test(id || ""))
    return new Response("Not found", { status: 404 });
  const record = await env.DB.prepare("SELECT * FROM cms_media WHERE id = ?")
    .bind(id)
    .first();
  if (!record || !env.MEDIA) return new Response("Not found", { status: 404 });
  const published = await mediaIsPublished(env.DB, id);
  if (!published && (await requireAdmin(request, env)))
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  const object = await env.MEDIA.get(record.object_key);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "Content-Type": record.content_type,
      "Cache-Control": published
        ? "public, max-age=0, must-revalidate"
        : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      ETag: object.httpEtag,
    },
  });
}

import { defineMiddleware } from "astro:middleware";
import { requireAdmin } from "./lib/cms/auth.js";
export const onRequest = defineMiddleware(async (context, next) => {
  const url = new URL(context.request.url);
  if (url.hostname === "www.quanelectrical.com") {
    url.hostname = "quanelectrical.com";
    return Response.redirect(url, 301);
  }
  if (
    ["/api/auth", "/api/callback", "/api/owner/drafts"].includes(url.pathname)
  )
    return Response.json(
      { error: "Use the website admin at /admin/." },
      { status: 410, headers: { "Cache-Control": "no-store" } },
    );
  if (url.pathname === "/owner" || url.pathname.startsWith("/owner/"))
    return context.redirect("/admin/", 302);
  context.locals.previewId = undefined;
  if (url.searchParams.has("preview")) {
    const denied = await requireAdmin(
      context.request,
      context.locals.runtime?.env || {},
    );
    if (denied) return denied;
    context.locals.previewId = url.searchParams.get("preview");
  }
  try {
    const response = await next();
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    if (
      context.locals.previewId ||
      url.pathname.startsWith("/admin") ||
      url.pathname.startsWith("/api/admin")
    ) {
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    } else if (response.headers.get("Content-Type")?.includes("text/html"))
      response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return new Response(
      "The website is temporarily unavailable. Please try again shortly.",
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
});

import { listRecords } from "../lib/cms/store.js";
import { recordPath } from "../lib/cms/public.js";
export const prerender = false;
export const GET = async ({ locals }) => {
  const records = await listRecords(locals.runtime.env.DB);
  const paths = new Set(
    records
      .filter(
        (r) =>
          r.type !== "faq" && r.type !== "review" && r.id !== "page:reviews",
      )
      .map(recordPath),
  );
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      [...paths]
        .map((p) => `<url><loc>https://quanelectrical.com${p}</loc></url>`)
        .join("") +
      "</urlset>",
    {
      headers: {
        "Content-Type": "application/xml",
        "Cache-Control": "no-store",
      },
    },
  );
};

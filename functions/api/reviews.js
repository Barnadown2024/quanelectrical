/** Published, manually maintained review snapshot. Makes no Google/API requests. */
import { getRecord, listRecords } from "../../src/lib/cms/store.js";
import { reviewView, GOOGLE_REVIEW_URL } from "../../src/lib/cms/reviews.js";
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
export async function onRequestGet({ env }) {
  try {
    if (!env.DB) throw new Error("No database");
    const record = await getRecord(env.DB, "page:reviews");
    if (!record) throw new Error("No review summary");
    return Response.json(
      reviewView(record.data, await listRecords(env.DB, { type: "review" })),
      { headers },
    );
  } catch {
    return Response.json(
      {
        available: false,
        mode: "manual",
        reviews: [],
        googleMapsUrl: GOOGLE_REVIEW_URL,
      },
      { status: 503, headers },
    );
  }
}

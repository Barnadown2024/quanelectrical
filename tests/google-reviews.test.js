import test from "node:test";
import assert from "node:assert/strict";
import { database } from "./helpers/d1.js";
import {
  importRecords,
  saveRecord,
  publishRecord,
} from "../src/lib/cms/store.js";
import { onRequestGet } from "../functions/api/reviews.js";
const summary = {
  id: "page:reviews",
  type: "page",
  slug: "reviews",
  data: {
    title: "What our customers say",
    overallRating: 5,
    reviewCount: 15,
    checkedDate: "2026-12-02",
    sourceUrl: "https://www.google.com/search?q=quanelectrical",
  },
};
const review = {
  id: "review:customer",
  type: "review",
  slug: "customer",
  data: {
    title: "Real Customer",
    body: "Original customer words.",
    rating: 5,
    sourceUrl: "https://www.google.com/maps/reviews/123",
  },
};
test("manual reviews preserve author words, rating and the checked date without Google API calls", async () => {
  const DB = database();
  await importRecords(DB, [summary, review]);
  const original = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = () => {
    requests++;
    throw new Error("External requests are disabled");
  };
  try {
    const response = await onRequestGet({
      env: {
        DB,
        GOOGLE_PLACES_API_KEY: "obsolete",
        GOOGLE_BUSINESS_REFRESH_TOKEN: "obsolete",
      },
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.mode, "manual");
    assert.equal(data.rating, 5);
    assert.equal(data.reviewCount, 15);
    assert.equal(data.checkedDate, "2026-12-02");
    assert.equal(data.reviews[0].author, "Real Customer");
    assert.equal(data.reviews[0].quote, "Original customer words.");
    assert.equal(requests, 0);
  } finally {
    globalThis.fetch = original;
  }
});
test("review draft edits stay private until published", async () => {
  const DB = database();
  await importRecords(DB, [summary, review]);
  let saved = await saveRecord(DB, {
    ...review,
    id: "review:private",
    slug: "private",
    data: { ...review.data, title: "New unpublished customer" },
  });
  let data = await (await onRequestGet({ env: { DB } })).json();
  assert.equal(data.reviews.length, 1);
  await publishRecord(DB, saved.id, saved.revision);
  data = await (await onRequestGet({ env: { DB } })).json();
  assert.equal(data.reviews.length, 2);
});
test("invalid stars and non-Google source links cannot be saved as Google reviews", async () => {
  const DB = database();
  await assert.rejects(
    () => saveRecord(DB, { ...review, data: { ...review.data, rating: 6 } }),
    /rating|stars/i,
  );
  await assert.rejects(
    () =>
      saveRecord(DB, {
        ...review,
        data: { ...review.data, sourceUrl: "https://example.com/fake-review" },
      }),
    /Google/,
  );
});
test("rating-only reviews and genuine Maps app source links can be saved", async () => {
  const DB = database();
  const saved = await saveRecord(DB, {
    ...review,
    data: {
      ...review.data,
      body: "",
      sourceUrl: "https://maps.app.goo.gl/example",
    },
  });
  assert.equal(saved.data.body, "");
  assert.equal(saved.data.rating, 5);
});

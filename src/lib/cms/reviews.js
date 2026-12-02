export const GOOGLE_REVIEW_URL =
  "https://www.google.com/search?q=quanelectrical&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95czydFPZ-J7vhJxjjXYwNl03FGKCZtqu5yfpAfFFQbkwJnfXgTgS0HmzpKFQq_Lic9MZjgjE%3D";
export function isGoogleSource(value) {
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      (/(^|\.)google\.com$/.test(u.hostname) ||
        ["share.google", "g.page", "maps.app.goo.gl"].includes(u.hostname))
    );
  } catch {
    return false;
  }
}
export function reviewView(summary, records) {
  return {
    available: true,
    mode: "manual",
    title: summary.title,
    intro:
      summary.intro ||
      "Selected customer feedback from our Google business listing.",
    rating: summary.overallRating,
    reviewCount: summary.reviewCount,
    checkedDate: summary.checkedDate,
    googleMapsUrl: summary.sourceUrl || GOOGLE_REVIEW_URL,
    reviews: records.map((r) => ({
      id: r.slug,
      author: r.data.title,
      quote: r.data.body,
      rating: r.data.rating,
      url: r.data.sourceUrl || summary.sourceUrl || GOOGLE_REVIEW_URL,
    })),
    attributions: [],
  };
}

/** Google Business Profile reviews only. Never call the paid Places API. */
const FALLBACK_URL =
  "https://www.google.com/search?q=quanelectrical&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95czydFPZ-J7vhJxjjXYwNl03FGKCZtqu5yfpAfFFQbkwJnfXgTgS0HmzpKFQq_Lic9MZjgjE%3D";
const safeUrl = (value) => {
  try {
    const u = new URL(value);
    return u.protocol === "https:" ? u.href : undefined;
  } catch {
    return undefined;
  }
};
const headers = {
  "Content-Type": "application/json;charset=UTF-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
const unavailable = () =>
  Response.json(
    {
      available: false,
      provider: "google-business-profile",
      reviews: [],
      googleMapsUrl: FALLBACK_URL,
    },
    { status: 503, headers },
  );
export async function onRequestGet({ env }) {
  const {
    GOOGLE_BUSINESS_CLIENT_ID: clientId,
    GOOGLE_BUSINESS_CLIENT_SECRET: secret,
    GOOGLE_BUSINESS_REFRESH_TOKEN: refresh,
    GOOGLE_BUSINESS_LOCATION: location,
  } = env;
  if (
    !clientId ||
    !secret ||
    !refresh ||
    !/^accounts\/\d+\/locations\/\d+$/.test(location || "")
  )
    return unavailable();
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: secret,
        refresh_token: refresh,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!tokenResponse.ok) return unavailable();
    const token = await tokenResponse.json();
    if (!token.access_token) return unavailable();
    const options = {
      headers: { Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    };
    const locationId = location.split("/").at(-1);
    const businessResponse = await fetch(
      `https://mybusinessbusinessinformation.googleapis.com/v1/locations/${locationId}?readMask=title,metadata`,
      options,
    );
    if (!businessResponse.ok) return unavailable();
    const business = await businessResponse.json();
    if (!/quan\s+electrical/i.test(business.title || "")) return unavailable();
    const googleMapsUrl = safeUrl(business.metadata?.mapsUri) || FALLBACK_URL;
    const reviews = [];
    let pageToken, rating, reviewCount;
    for (let page = 0; page < 10; page++) {
      const query = new URLSearchParams({
        pageSize: "50",
        orderBy: "updateTime desc",
      });
      if (pageToken) query.set("pageToken", pageToken);
      const response = await fetch(
        `https://mybusiness.googleapis.com/v4/${location}/reviews?${query}`,
        options,
      );
      if (!response.ok) return unavailable();
      const data = await response.json();
      if (page === 0) {
        rating =
          typeof data.averageRating === "number"
            ? data.averageRating
            : undefined;
        reviewCount =
          typeof data.totalReviewCount === "number"
            ? data.totalReviewCount
            : undefined;
      }
      for (const review of data.reviews || [])
        reviews.push({
          id: review.reviewId,
          author: review.reviewer?.displayName || "Google reviewer",
          avatar: safeUrl(review.reviewer?.profilePhotoUrl),
          quote: review.comment || "",
          rating: { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }[
            review.starRating
          ],
          relativeTime: review.updateTime
            ? new Date(review.updateTime).toLocaleDateString("en-IE", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })
            : "",
          url: googleMapsUrl,
        });
      pageToken = data.nextPageToken;
      if (!pageToken) break;
    }
    return Response.json(
      {
        available: true,
        provider: "google-business-profile",
        rating,
        reviewCount,
        googleMapsUrl,
        reviews,
        attributions: [],
      },
      { headers },
    );
  } catch {
    return unavailable();
  }
}

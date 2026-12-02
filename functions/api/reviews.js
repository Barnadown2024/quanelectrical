/** Live Google Places feed. Keys stay server-side; review content is never persisted. */
const FALLBACK_URL='https://www.google.com/search?q=quanelectrical&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95czydFPZ-J7vhJxjjXYwNl03FGKCZtqu5yfpAfFFQbkwJnfXgTgS0HmzpKFQq_Lic9MZjgjE%3D';
const safeUrl=(value)=>{try {const url=new URL(value);return url.protocol==='https:'?url.href:undefined}catch{return undefined}};
const headers={'Content-Type':'application/json;charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const unavailable=()=>Response.json({available:false,reviews:[],googleMapsUrl:FALLBACK_URL},{status:503,headers});

export async function onRequestGet({env}) {
  const key=env.GOOGLE_PLACES_API_KEY;
  const placeId=env.GOOGLE_PLACE_ID;
  if (!key || !placeId || !/^[A-Za-z0-9_-]+$/.test(placeId)) return unavailable();
  try {
    const response=await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=en`,{
      headers:{'X-Goog-Api-Key':key,'X-Goog-FieldMask':'displayName,rating,userRatingCount,googleMapsUri,reviews,attributions'},
      signal:AbortSignal.timeout(10000),cache:'no-store',
    });
    if (!response.ok) return unavailable();
    const data=await response.json();
    if (!/quan\s+electrical/i.test(data.displayName?.text||'')) return unavailable();
    const googleMapsUrl=safeUrl(data.googleMapsUri)||FALLBACK_URL;
    const reviews=(Array.isArray(data.reviews)?data.reviews:[]).slice(0,5).map(review=>({
      id:review.name,
      author:review.authorAttribution?.displayName||'Google reviewer',
      authorUrl:safeUrl(review.authorAttribution?.uri),
      avatar:safeUrl(review.authorAttribution?.photoUri),
      quote:review.originalText?.text||review.text?.text||'',
      rating:typeof review.rating==='number'?Math.min(5,Math.max(1,review.rating)):undefined,
      relativeTime:review.relativePublishTimeDescription||'',
      url:safeUrl(review.googleMapsUri)||googleMapsUrl,
    }));
    return Response.json({available:true,rating:typeof data.rating==='number'?data.rating:undefined,reviewCount:typeof data.userRatingCount==='number'?data.userRatingCount:undefined,googleMapsUrl,reviews,attributions:(data.attributions||[]).map(a=>({name:a.provider,uri:safeUrl(a.providerUri)}))},{headers});
  } catch {return unavailable()}
}

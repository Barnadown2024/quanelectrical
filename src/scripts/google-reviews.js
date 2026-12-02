/** Uses textContent and validated URLs for all external review content. */
export async function getGoogleReviews() {
  const response=await fetch('/api/reviews',{cache:'no-store',credentials:'omit'});
  const data=await response.json();
  if (!response.ok || !data.available) throw new Error('Google reviews are temporarily unavailable.');
  return data;
}
const safeUrl=value=>{try {const u=new URL(value);return u.protocol==='https:'?u.href:undefined}catch{return undefined}};
function link(text,url,className) {
  const el=document.createElement('a');el.textContent=text;el.href=safeUrl(url)||'#';el.target='_blank';el.rel='noopener noreferrer';el.className=className;return el;
}
export function renderGoogleReviewCards(container,data,{dark=true}={}) {
  container.replaceChildren();
  for(const review of data.reviews||[]) {
    const card=document.createElement('article');card.className=dark?'rounded-2xl border border-slate-700 bg-slate-800/60 p-6 sm:p-8':'review-card';
    const header=document.createElement('div');header.className='flex items-center gap-3';header.style.cssText='display:flex;align-items:center;gap:12px';
    if(safeUrl(review.avatar)){const img=document.createElement('img');img.src=review.avatar;img.alt=review.author;img.width=40;img.height=40;img.loading='lazy';img.referrerPolicy='no-referrer';img.style.cssText='border-radius:50%;width:40px;height:40px';header.append(img)}
    const author=link(review.author,review.authorUrl||review.url,dark?'font-semibold text-white':'');header.append(author);card.append(header);
    if(typeof review.rating==='number'){const stars=document.createElement('p');stars.textContent='★'.repeat(Math.round(review.rating));stars.setAttribute('aria-label',`${review.rating} out of 5 stars`);stars.className=dark?'mt-4 tracking-widest text-amber-400':'stars';card.append(stars)}
    if(review.quote){const quote=document.createElement('blockquote');quote.textContent=review.quote;quote.className=dark?'mt-4 whitespace-pre-line text-base leading-relaxed text-slate-200':'';card.append(quote)}
    if(review.relativeTime){const when=document.createElement('p');when.textContent=review.relativeTime;when.className=dark?'mt-4 text-xs text-slate-400':'small muted';card.append(when)}
    card.append(link('Read on Google',review.url,dark?'mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-amber-400 underline underline-offset-4':'btn small-btn'));
    container.append(card);
  }
}
export function mountGoogleReviews(root) {
  if(root.dataset.mounted)return;root.dataset.mounted='true';
  const load=async()=>{
    const status=root.querySelector('[data-google-status]');
    try {
      const data=await getGoogleReviews();
      const summary=root.querySelector('[data-google-summary]');
      summary.replaceChildren();summary.hidden=true;
      if(typeof data.rating==='number'&&typeof data.reviewCount==='number'){
        summary.textContent=`${data.rating.toFixed(1)} out of 5 · ${data.reviewCount} Google reviews`;summary.className='mt-7 text-xl font-semibold text-amber-400';summary.hidden=false;
      }
      renderGoogleReviewCards(root.querySelector('[data-google-cards]'),data);
      root.querySelector('[data-google-source]').href=data.googleMapsUrl;
      status.textContent=data.reviews.length?'Updated automatically from Google.':'Read the latest reviews on Google.';
      const attrs=root.querySelector('[data-google-attributions]');
      renderGoogleAttributions(attrs,data);
    } catch {status.textContent='Selected reviews checked on 2 December 2026. Read the latest feedback on Google.'}
  };
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}},{rootMargin:'150px'});observer.observe(root)}else load();
}

export function renderGoogleAttributions(container,data){
  container.replaceChildren();for(const attribution of data.attributions||[])if(attribution.name)container.append(link(attribution.name,attribution.uri,'mr-3 underline'));
}

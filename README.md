# Quan Electrical — quanelectrical.com

Professional electrician website for **Kilkenny, Ireland** (Larry Quan). Built with Astro, Tailwind CSS, and a full Git-based CMS so content can be updated without touching code.

## Stack

- **Astro** — static site, SEO-friendly
- **Tailwind CSS v4** — styling (`@tailwindcss/vite` + `@tailwindcss/typography`)
- **MDX** — rich content (e.g. blog)
- **Decap CMS** — admin at `/admin`; content in Git (GitHub backend)
- **Cloudflare Pages** — host + optional Functions (OAuth, contact form)

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:4321](http://localhost:4321).  
CMS admin: [http://localhost:4321/admin](http://localhost:4321/admin).

## Build & deploy (Cloudflare Pages)

```bash
npm run build
npx wrangler pages deploy dist --project-name quanelectrical
```

Or connect this repo in the Cloudflare Pages dashboard for automatic deploys on push.

## CMS (Decap) on Cloudflare Pages

Decap uses the **GitHub** backend. For login to work on Cloudflare Pages you need a GitHub OAuth proxy:

1. **GitHub OAuth App**  
   Create an app at [GitHub Developer Settings](https://github.com/settings/developers).  
   Homepage: `https://quanelectrical.com` (or your Pages URL).  
   Callback: `https://your-site.pages.dev/api/auth` (or your proxy URL).

2. **OAuth proxy**  
   Use a Cloudflare Worker/Pages Function that implements the [GitHub OAuth flow](https://decapcms.org/docs/github-backend/) and exposes `GET/POST /api/auth`.  
   Example projects: [decap-proxy](https://github.com/sterlingwes/decap-proxy), [netlify-cms-cloudflare-pages](https://github.com/i40west/netlify-cms-cloudflare-pages).

3. **Config**  
   In `public/admin/config.yml` set:
   - `backend.repo` → your GitHub repo (e.g. `Barnadown2024/quanelectrical`)
   - `backend.base_url` → your Cloudflare Pages URL (where the OAuth proxy runs)
   - `backend.auth_endpoint` → `api/auth`

Until the proxy is set up, use the CMS locally with [Decap’s local development flow](https://decapcms.org/docs/local-development/) (e.g. `npx decap-server`).

## Content structure (CMS-managed)

- **Site settings** — `src/data/settings.json` (phone, email, address, hours, social)
- **Services** — `src/content/services/*.md`
- **Projects** — `src/content/projects/*.md`
- **Testimonials** — `src/content/testimonials/*.md`
- **FAQs** — `src/content/faqs/*.md`
- **Blog** — `src/content/blog/*.mdx`

Uploads go to `public/uploads/`.

## About / copy

The “About” and service copy can be refined once Larry confirms experience, certifications, and exact service list. Placeholder content is based on public snippets (Lead Foreman, domestic/commercial/industrial, Dublin Institute of Technology).

## Scripts

| Command        | Action           |
|----------------|------------------|
| `npm run dev`  | Start dev server |
| `npm run build`| Production build |
| `npm run preview` | Preview build |


## Owner projects and social sharing

The owner dashboard is at `/owner/`. It uses the existing GitHub OAuth app and permits accounts with push access to `Barnadown2024/quanelectrical`. OAuth credentials stay in memory and the server validates state and popup origin.

The repository is **public**. Draft text and new photographs are therefore stored privately in the existing D1 database using `migrations/0002_owner_drafts.sql`; they are not committed to Git. Apply that migration before deploying. Only `Publish project` / `Publish changes` commits project Markdown and photos to main, triggering the existing Cloudflare Git build. Save draft on a published item keeps the existing page online. The dashboard verifies the actual project page/version before sharing. Website update time is separate from the save itself.

Owners can upload JPG/PNG/WebP photographs, add captions, select/reorder a cover, preview a project, and prepare Facebook, Instagram, WhatsApp, email and copied-link shares. Instagram uses downloadable square/portrait/Story PNGs and a copied caption. No social messages or posts are sent automatically. HEIC photos must first be converted to JPG. Google reviews are read-only and have no owner editing workflow.

The legacy `/admin/` CMS now manages other site content; its project and testimonial collections are removed to prevent private drafts being committed to public Git. Existing testimonial files are retained as a dated initial fallback.

## Automatic Google reviews: one-time setup

1. Create/select a Google Cloud project, enable billing and Places API (New), and review its request pricing/quotas. These Google account/billing steps require the account holder.
2. Create a server API key restricted to Places API (New), with a suitable daily quota. Never put this key in browser code or Git.
3. Confirm Quan Electrical’s Google Place ID against its name, website and supplied business listing.
4. Store `GOOGLE_PLACES_API_KEY` and `GOOGLE_PLACE_ID` as Cloudflare Pages production secrets, then redeploy. Use `wrangler pages secret put NAME --project-name quanelectrical` with stdin or the Cloudflare dashboard; do not place secrets in command arguments.
5. Verify `/api/reviews` returns `available: true`, the correct business rating/count, review text and author/source attribution. Verify the live homepage replaces the initial fallback automatically.

`/api/reviews` uses the official Places API and requests a selection of up to five reviews. It does not scrape Google or persist/cache API review content. The homepage fetches when the review area is approached. Google attribution and direct review/author links are preserved. Missing credentials/provider failures retain the dated pre-existing verified testimonials and a link to Google, without claiming a successful refresh. The owner performs no review maintenance after setup.

Google attribution logos are unmodified official assets from https://developers.google.com/static/maps/documentation/images/Google_Maps_Attribution_Assets.zip.

## Checks

`npm test` runs authentication, repository publishing, private D1 draft and Google response tests. `npm run build` produces the static site. Browser checks should include private draft round trips, upload processing, version-verified social sharing, image export, and the automatic reviews success/fallback paths.

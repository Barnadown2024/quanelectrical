# Quan Electrical — quanelectrical.com

Astro 5 / Tailwind 4 website hosted on the existing Cloudflare Pages project `quanelectrical`. The owner manages all public pages at **https://quanelectrical.com/admin/**. `/owner/` redirects there.

## Owner workflow

1. Enter an authorised email at `/admin/`, then the eight-digit code sent to that address. Codes expire in ten minutes; sessions last twelve hours.
2. Choose a section from the navy sidebar: Homepage, About, Services, Projects, FAQs, Contact, Privacy, Terms, Settings, Google Reviews or Sharing. On phones, swipe the navigation strip to reach every section.
3. Edit text/images. Save draft keeps changes private. Preview opens the actual page using the saved draft and requires your signed-in session.
4. Publish updates the website directly. No GitHub login, commit or rebuild is involved. Concurrent edits are rejected rather than overwritten.
5. Archive/Restore removes/restores collection items without permanently deleting them. Existing published addresses remain fixed.

The Admin follows the original owner-dashboard mockup: navy sidebar, amber active section, consistent editing panels and draft summary previews. Projects opens with photo cards, real publication/draft counts, All/Published/Drafts/Archived filters and direct sharing actions.

Projects support multiple JPEG/PNG/WebP photographs, captions, alt text, cover selection and display order. Browser resizing and server decode/re-encoding remove photo metadata. HEIC must be exported as JPEG first. New media is private in R2; the website serves it publicly only when referenced by published content.

Sharing provides the original two-column composer with platform choices, editable caption, a live branded post preview, photograph selector and square/portrait/Story PNGs. Nothing is posted or sent automatically. Instagram uses an exported photo and copied caption. Shared links are checked against the actual published project/version.

## Data and access

- D1 binding `DB`: existing `quanelectrical-db`. `contact_submissions` is preserved. `cms_records` contains separate draft and published snapshots and revision checks.
- R2 binding `MEDIA`: **private** bucket `quanelectrical-media`. Keep public bucket access disabled.
- Runtime secrets `ADMIN_EMAILS` (comma-separated allowlist) and `ADMIN_AUTH_SECRET` (cryptographic random secret) enable login. No public-address fallback is allowed.
- The private `MAILER` service binding sends sign-in codes and enquiry alerts through Cloudflare Email Service. `NOTIFICATION_EMAIL` controls the alert destination. Legacy Resend settings are unused. Updating the public contact email in Settings does not grant admin access.
- Sessions use hashed random tokens and Secure/HttpOnly/SameSite cookies; challenges are hashed, expire, permit five guesses and are rate limited by address/IP. Removing an email from the allowlist revokes its access on the next request.
- Legacy GitHub OAuth routes return 410 and Decap has been removed. GitHub remains a developer source/deployment system only. Legacy function/helper files are retained for historical tests and are not routed by the advanced-mode Worker.
- Google Reviews in Admin manages manually copied reviews and the dated rating summary. Published reviews are stored in D1; drafts stay private. `/api/reviews` returns only published content and never calls Google.

## Develop and verify

```sh
npm ci
wrangler d1 execute quanelectrical-db --local --file=migrations/0003_content_admin.sql
node scripts/import-content.mjs /tmp/quan-cms-seed.sql
wrangler d1 execute quanelectrical-db --local --file=/tmp/quan-cms-seed.sql
npm run build
wrangler pages dev dist
npm test
node scripts/check-cms-runtime.mjs
```

Use `.dev.vars` for local secrets; it is ignored. Local D1/R2 state is isolated from production. `scripts/import-content.mjs` emits idempotent seed SQL and does not overwrite existing records. `src/lib/cms/seed.json` is the retained initial public website content, not the live source of truth after migration. Do not copy production drafts, database exports or keys into Git.

The Astro Cloudflare adapter generates an advanced-mode Worker; the build flattens it to `_worker.js` and retains its imported Wasm module so Pages can package the image decoder. Every retained API is routed through `src/pages/api/`; the old root `functions/` directory does not run alongside it. Apex redirection, security headers and authenticated preview checks are in `src/middleware.ts`. Sitemap routes read published D1 records. New public content and metadata are server rendered.

For desktops whose synced build directory becomes inaccessible, `npm run build -- --outDir /tmp/quan-cms-dist` and `wrangler pages dev /tmp/quan-cms-dist` use an ordinary temporary build directory. Production continues to build to `dist`.

## Deploy and recover

```sh
npm test
npm run build
wrangler pages deploy dist --project-name quanelectrical --branch main
```

User preference authorises publication after checks. Preserve the current Pages project/domain/audience. Before migration, export D1 outside Git and retain the prior deployment ID. Apply additive SQL migrations and initial import before switching the public renderer. Verify record counts, known service/project URLs, admin/API privacy, assets and live website.

Recovery must retain current D1/R2 content. Rolling source back to the old Git-only renderer can hide newly authored content; prefer the last working CMS deployment or a forward fix. Keep a D1 export (including current CMS records) and R2 media backup plus deployed source version. Restore/test these in an isolated database/bucket before any production restore. Never reseed over newer content or delete the current storage to roll back application code.

## Manual Google reviews — no paid connection

The owner chose manual updates on 2 December 2026. No Google API, OAuth connection, billing account or paid review widget is needed. The homepage renders published D1 review records without contacting Google.

In Admin, open **Google Reviews** to add or edit a reviewer name, original review text, stars and Google source link. Use **Edit rating summary** to update the overall Google rating, total review count and date checked. Save draft and Preview keep edits private; Publish updates the homepage immediately. Copy genuine reviews accurately and check the summary against the Google listing. The website clearly displays the date checked and links to Google for current feedback.

All 15 reviews visible on the Google listing were copied on 2 December 2026: 13 written reviews and two rating-only entries, preserving names, wording and stars. The 5.0 / 15 summary remains dated 2 December 2026. Existing Google API setup was stopped before an access application or OAuth authorisation was submitted; no review service is used.

## Dependency scope

This migration retains the approved Astro 5 / Cloudflare adapter 12 runtime. npm reports advisories in that older dependency tree. Image transformation endpoints use passthrough (no native Sharp at runtime); owner HTML/MDX, Astro actions, server islands and hydrated component rendering are not used. A framework-major upgrade is a separate compatibility project; do not run `npm audit fix --force` as part of this migration.

## Cloudflare outgoing email

`workers/mailer/` is a private Worker with public endpoints disabled and a `send_email` binding restricted to info@quanelectrical.com and diarmuidj.keane@gmail.com. Both were observed Verified in Cloudflare. The website invokes it through the internal MAILER binding; no external API key or Resend fallback is used.

Sender: `Quan Electrical <noreply@notify.quanelectrical.com>`. Onboard only `notify.quanelectrical.com` for Email Sending. Its bounce MX, SPF, DKIM and DMARC records are separate from the root domain's Microsoft 365 incoming mail records; never replace the root MX records with Cloudflare routing records. Sending to the two verified addresses uses Cloudflare's free verified-destination capability; no Workers Paid upgrade is required.

Deploy the private Worker before the website:

```sh
npx wrangler deploy --config workers/mailer/wrangler.toml
npm run build
npx wrangler pages deploy dist --project-name quanelectrical --branch main
```

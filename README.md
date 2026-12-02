# Quan Electrical — quanelectrical.com

Astro 5 / Tailwind 4 website hosted on the existing Cloudflare Pages project `quanelectrical`. The owner manages all public pages at **https://quanelectrical.com/admin/**. `/owner/` redirects there.

## Owner workflow

1. Enter an authorised email at `/admin/`, then the eight-digit code sent to that address. Codes expire in ten minutes; sessions last twelve hours.
2. Choose Homepage, About, Services, Projects, FAQs, Contact, Privacy, Terms or Settings.
3. Edit text/images. Save draft keeps changes private. Preview opens the actual page using the saved draft and requires your signed-in session.
4. Publish updates the website directly. No GitHub login, commit or rebuild is involved. Concurrent edits are rejected rather than overwritten.
5. Archive/Restore removes/restores collection items without permanently deleting them. Existing published addresses remain fixed.

Projects support multiple JPEG/PNG/WebP photographs, captions, alt text, cover selection and display order. Browser resizing and server decode/re-encoding remove photo metadata. HEIC must be exported as JPEG first. New media is private in R2; the website serves it publicly only when referenced by published content.

Sharing prepares Facebook, Instagram, WhatsApp, email, copied links/captions and square/portrait/Story PNGs. Nothing is posted or sent automatically. Instagram uses an exported photo and copied caption. Shared links are checked against the actual published project/version.

## Data and access

- D1 binding `DB`: existing `quanelectrical-db`. `contact_submissions` is preserved. `cms_records` contains separate draft and published snapshots and revision checks.
- R2 binding `MEDIA`: **private** bucket `quanelectrical-media`. Keep public bucket access disabled.
- Runtime secrets `ADMIN_EMAILS` (comma-separated allowlist) and `ADMIN_AUTH_SECRET` (cryptographic random secret) enable login. No public-address fallback is allowed.
- Existing `RESEND_API_KEY` and `EMAIL_FROM` send sign-in codes; `NOTIFICATION_EMAIL` controls enquiry alerts separately. Updating the public contact email in Settings does not grant admin access.
- Sessions use hashed random tokens and Secure/HttpOnly/SameSite cookies; challenges are hashed, expire, permit five guesses and are rate limited by address/IP. Removing an email from the allowlist revokes its access on the next request.
- Legacy GitHub OAuth routes return 410 and Decap has been removed. GitHub remains a developer source/deployment system only. Legacy function/helper files are retained for historical tests and are not routed by the advanced-mode Worker.
- Google reviews are read-only and use `/api/reviews`. No API review content is persisted.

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

## Automatic Google reviews — no paid review service

The owner explicitly requires no Google or third-party review fees. `/api/reviews` therefore uses only the Google Business Profile APIs; the paid Places endpoint and key flow are removed, with a regression test preventing their use. No billing account or paid Google service has been activated by this work.

The user confirmed that `diarmuidj.keane@gmail.com` manages Quan Electrical's verified Business Profile. The remaining one-time prerequisites are Google API project approval and OAuth authorisation by that manager. Follow Google's Business Profile prerequisites and OAuth documentation; do not attach billing or purchase a widget. If Google requires a billing action, stop and report it rather than enrolling the user.

Server-only secrets: `GOOGLE_BUSINESS_CLIENT_ID`, `GOOGLE_BUSINESS_CLIENT_SECRET`, `GOOGLE_BUSINESS_REFRESH_TOKEN`, `GOOGLE_BUSINESS_LOCATION` (accounts/ACCOUNT/locations/LOCATION). Use a production OAuth consent configuration so refresh access is not limited by a testing-mode token expiry. Read the correct managed location before configuring it. The implementation uses only read calls and exposes no reply/edit controls.

The route refreshes access automatically, verifies the business name, retrieves paginated reviews/rating/count and preserves author/source attribution. It does not persist API review content. Until connected it returns `available:false`; the homepage retains the pre-existing verified reviews and explicitly dated 2 December 2026 snapshot. No ongoing owner review entry is required after authorisation, but revoked access needs reconnecting.

Sources: https://developers.google.com/my-business/content/prereqs ; https://developers.google.com/my-business/content/implement-oauth ; https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list .

## Dependency scope

This migration retains the approved Astro 5 / Cloudflare adapter 12 runtime. npm reports advisories in that older dependency tree. Image transformation endpoints use passthrough (no native Sharp at runtime); owner HTML/MDX, Astro actions, server islands and hydrated component rendering are not used. A framework-major upgrade is a separate compatibility project; do not run `npm audit fix --force` as part of this migration.

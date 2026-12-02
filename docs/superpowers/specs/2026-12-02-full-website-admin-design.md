# Quan Electrical — full website admin

## Intent and agreed direction

The owner wants the familiar page-by-page admin structure used on LorraineNolan.com, covering the whole Quan Electrical website. The user confirmed the proposed Homepage, About, Services, Projects, Sharing, Google Reviews and Settings scope, including homepage text, services and contact details. Daily content management must not require GitHub sign-in or commits. The existing public brand, domain and site audience remain in place.

This is a content-management migration, not just a new dashboard skin. Existing content and project links must survive it. Publication is authorised by the user's standing website instructions after appropriate checks.

## Approaches

1. **Direct Cloudflare content management — selected direction.** Reuse Astro for public presentation, the existing Cloudflare Pages project and D1 database, and add R2 for photographs. An authenticated admin saves directly to this storage. Public pages render the published records on request. This delivers the requested owner experience without rebuilds for every edit.
2. **Hide GitHub behind a new login.** This would still commit owner content to the public repository and wait for deployments. It does not satisfy the requested publishing/storage structure and is rejected.
3. **Migrate to a separate hosted CMS or WordPress.** This would provide an editor but introduces a separate platform and migration without a requirement for it. It is not the selected direction.

GitHub may continue to hold application source and trigger developer deployments. It must not be used by the owner login, content API, photo upload, draft save or Publish action.

## Admin experience

Canonical entry is `/admin/`. `/owner/` redirects there so previous bookmarks keep working. Use Quan navy/amber branding and Lorraine's familiar structure: header with View website and Sign out, horizontal page tabs that scroll on phones, section cards, labelled editing forms, Add/Edit controls, ordering controls and Preview, Save draft and Publish actions. Body text is at least 16px and task-critical labels at least 14px. Keyboard access, labelled errors and unsaved-change protection are required.

Modules:

| Module | Editable content and behaviour |
| --- | --- |
| Homepage | Hero heading, eyebrow, supporting copy, image, trust statements, section headings and introductions, featured service/project choices, call-to-action copy and buttons. |
| About | Page heading/introduction, main image, introduction and ordered text sections, call to action. |
| Services | Listing-page heading/introduction; add/edit/archive/reorder services; service title, summary, image, body and pricing notes. Preserve existing service URLs. |
| Projects | Listing-page heading/introduction; add/edit/archive/reorder projects; title, area, date, category, text, multiple photos/captions, cover and homepage feature choice. Keep private drafts and published versions separate. |
| FAQs | Heading/introduction and add/edit/archive/reorder questions and answers. |
| Contact | Page heading/introduction, form explanatory text and confirmation copy. Shared phone, email, address and hours are edited in Settings and reflected everywhere. The existing enquiry submission/email flow remains functional. |
| Privacy & terms | Page headings and body sections, with mandatory Google attribution links retained. Update the owner-login/storage description for the new system. These are editable text pages, not an automatic legal-document generator. |
| Settings | Business name, tagline, phone, public email, address, hours, social profile/contact links, navigation labels/order/visibility and default social preview image. Existing fixed route destinations stay valid. |
| Google Reviews | Read-only connection status, source link and automatic review display. No review entry, selection or editing. |
| Sharing | Share a published project through Facebook, Instagram, WhatsApp, email or copy link; retain caption copying and square/portrait/Story image export. Icons retain text labels. |

The repository also contains two blog source files but no public blog routes. Preserve those files as source material; adding a public blog is outside this migration of the existing website.

Do not add customer messages, analytics, booking, payments or automatic social posting. Sharing prepares material for the user to send in the destination app; Instagram has no promised browser auto-posting flow.

## Login and access

Builder proposal: use an email sign-in code rather than copying Lorraine's password implementation. This keeps the entry screen simple, removes the need for a GitHub account or a new password, and uses the site's existing transactional email service. A successful code exchange creates a server session. The user must designate the admin email before access is enabled; never infer that a public contact address is authorised and never provide a hardcoded/fallback password.

Only the configured `ADMIN_EMAIL` can request a usable code. Return the same generic response for all email addresses. Generate codes cryptographically, store only keyed hashes, expire them after 10 minutes, allow at most 5 verification attempts per challenge, and invalidate them after use. Limit sends per address and IP, and limit verification attempts per IP using D1 state. Do not put codes in URLs, logs or browser storage. Send only sign-in mail explicitly triggered by the person signing in; do not send invitations or setup messages autonomously.

Use a random 256-bit opaque session token, hash it in D1, and send it only as a Secure, HttpOnly, SameSite=Lax, host-only cookie. Session lifetime is 12 hours. Sign out revokes the token. All mutation endpoints require a valid session and same-origin requests. No credentials in localStorage. Preview responses and authenticated APIs are private/no-store. Never expose the configured admin email in a public API response.

This login choice and the admin email require the user's confirmation before production access is changed. The builder can implement and test the complete flow with an isolated email fixture while waiting.

## Runtime and storage

Retain Astro 5 and use the compatible Cloudflare adapter 12.x with on-demand rendering on the existing Cloudflare Pages project. Do not migrate to a new Workers project or a newer Astro major. Astro's version-5 documentation supports this deployment route. Pages advanced-mode output owns routing, so port every retained Pages Function into Astro API routes/middleware; do not assume the old `functions/` folder still executes alongside the generated Worker.

Retain `/api/contact`, `/api/reviews` and apex-domain redirection. Replace GitHub OAuth routes with the session endpoints; remove Decap and its browser assets/configuration. Add authenticated content/media/preview APIs. Existing OAuth secrets can remain unused until the new admin is verified, then document optional revocation separately; do not expose or reuse them.

D1 stores singleton page documents, collection records, private drafts, immutable published snapshots, revisions, sessions, challenges and media references. Each successful write returns its new revision. Writes compare an expected revision and reject stale edits with 409; no silent overwrites. Draft saves never change the published snapshot. Publish atomically replaces the published snapshot only after the complete document and referenced uploads validate. Store record ordering explicitly. Archive is recoverable and removes the published record from public listings/detail routes; do not permanently purge content in the initial admin.

R2 stores newly uploaded images in a private bucket. Serve them through a website media route: published references are public; draft-only media requires an editor session. Do not expose a public bucket URL or make all uploads public. Process JPEG/PNG/WebP through the existing resize/re-encode flow to strip EXIF, validate signatures/types/limits server-side, use random object keys and retain captions/alt text. Uploads are tied to the active editor and block save/navigation until complete. Do not add destructive automatic media cleanup in the first release.

Public pages, canonical/meta tags, OG previews and structured data read the same published snapshot. New project/service slugs use unique validated IDs; an existing published slug is immutable in this release. Render public HTML on the server so search and social crawlers receive the current title, image and description. Keep published-page version markers for sharing checks. Update dynamic sitemap output from published records only; drafts, previews, archived records and admin pages are excluded.

Use plain text or a constrained Markdown subset for bodies, rendered with HTML disabled and safe URL validation; never execute MDX or render raw owner HTML. Headings, paragraphs, lists and safe links must remain usable. Preserve the existing trusted text/formatting through migration. All media and navigation links reject script/data protocols except private image processing's accepted data-URL input before upload. JSON-LD retains script-breakout escaping.

## Migration and deployment

1. Export and verify a recovery copy of existing D1 data and retain the current deployment/commit before migration. Keep backups outside the public repository. Existing enquiry records must remain untouched.
2. Prepare an idempotent import of all current settings, page text/images, seven services, three published projects, four FAQs and any real private D1 drafts/photos. Import drafts as private. Preserve record IDs, existing public URLs and original image references. Never overwrite newer migrated records on rerun. Leave the two unused blog source files intact.
3. Existing public images can remain at their current `/uploads/` paths. New uploads use R2. Previously published source history is not rewritten or deleted by this migration.
4. Provision the private R2 binding and additive D1 tables in the existing account; validate required bindings and the email sender configuration. Designate the admin address with the user. No new paid plan/billing acceptance without the required account-holder action.
5. Deploy a preview of the same application and verify it without production writes or sending unsolicited email. Keep preview content/storage isolated from production.
6. Import production data before switching the public renderer; deploy to the existing Pages project/domain; verify all public pages and normal owner login/publication using a reversible clearly labelled check if needed. No invented projects or testimonials should remain public after verification.
7. Code rollback alone is insufficient after new content is authored: retain D1/R2 and a recovery procedure that can render/export its latest published content. Never roll back by replacing it with old repository content. Record the deployment and checks.

## Google reviews

Keep the already implemented official Places API route, author attribution, source links, provider logos and unavailable-state behaviour. No API review content is persisted. Display the existing dated verified snapshot until a successful live connection replaces it. The owner has no manual review work. Automatic activation remains blocked on the separate one-time Google project/billing/API-key/Place-ID setup; this admin migration must not claim to resolve that prerequisite or touch the unrelated Truckers project.

## Acceptance evidence

- An owner can request/verify a code, reload an authenticated admin, edit each module, save/reopen a draft, preview privately, publish and sign out without any GitHub network request.
- Unauthorised, expired/reused-code, too-many-attempts, wrong-origin and revoked-session requests fail; neither draft JSON nor draft-only images are publicly readable.
- Published edits appear in server HTML, SEO metadata, shared project links and the dynamic sitemap; drafts and archives do not leak. Concurrent saves/publishes return a visible conflict rather than overwriting work.
- Existing project/service URLs, images, enquiry submission behaviour, Google attribution and social preparation/downloads still work on desktop and phone.
- The import can run twice without overwriting authored content; current D1 private photos survive; a failed publish or upload leaves the previous public snapshot intact.
- Node tests, Astro production build, Cloudflare runtime checks, independent review and public live browser verification pass before reporting completion. Real email deliverability and authorised production login are reported separately from fixture tests.

## Builder choices and unresolved owner input

Builder chooses focused module/file boundaries, exact schema and endpoint names, editor controls and validation limits, and compatible dependency patch versions during implementation. Preserve the above contracts and avoid a broad dependency upgrade.

The user needs to confirm the proposed email-code login and designate the admin email. They also need to approve this written design under the applicable brainstorming workflow before implementation. No additional publishing approval is required by their standing website instruction.

## Subsequent user direction — 2 December 2026

The user requires review extraction without paying Google or any provider. Replace the Places API approach with Google Business Profile API reads and server-side refresh-token authentication; never call the paid Places endpoint even if old credentials exist. The user confirmed diarmuidj.keane@gmail.com manages the verified listing. API approval/OAuth remain one-time prerequisites; no billing or widget subscription is authorised. The displayed dated fallback remains honest until a successful connection. This supersedes the earlier Places/billing setup section.

## Confirmed email provider — 2 December 2026

Use Cloudflare Email Service, not Resend. The user approved activation of notify.quanelectrical.com with isolated sender DNS records and free sending to the two already verified addresses. Existing Microsoft365 root mailbox MX remains unchanged. The site calls a private recipient-restricted Worker through a service binding. Real code delivery, production sign-in, draft save and publish were verified. This supersedes any earlier interpretation that Resend should be configured.

2026-12-02 user override: reviews are now maintained manually in Admin, with no automatic Google API connection. Google Reviews manages reviewer name, original text (optional for genuine rating-only entries), stars, source link and order, plus homepage rating/count/date-checked summary. Same private draft/preview/publish workflow as other content. Initial content is all 15 reviews visible on the Google listing, including two ratings without text; no fabricated comments. Google setup stopped; no paid services or billing changes.

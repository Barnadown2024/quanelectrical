# Full Website Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Replace GitHub owner content management with full page editing and direct Cloudflare publication.
**Architecture:** Astro 5 on-demand rendering on the existing Pages project; D1 records retain draft and published snapshots, R2 holds private media, and email-code sessions protect the admin. Port retained Functions to Astro endpoints and preserve domain routing.
**Tech Stack:** Astro 5, Cloudflare adapter 12, D1, R2, Web Crypto, existing Resend email integration.
**Spec:** docs/superpowers/specs/2026-12-02-full-website-admin-design.md

## Global Constraints

- Preserve all existing public content, URLs, enquiries and site audience; no new blog.
- GitHub has no role in owner authentication, save, upload or publishing.
- ADMIN_EMAIL must be explicitly designated; disabled access without it. Google activation remains separately pending.
- Private drafts, revision conflicts, server HTML/metadata, source attribution and safe rendering are required.
- Use existing checkout/feature branch, preserving unrelated files; user has instructed implementation and default publication.

## Review Focus

- A saved edit to a published item must remain private until Publish: test snapshots independently.
- A stale save/archive/publish must reject without changing a newer record: test CAS.
- Direct requests for a draft-only media ID must fail without a session: test publication references.
- Used/expired/guessed codes must not create sessions; missing config fails closed: test replay, limits and expiry.
- Migration reruns must preserve authored records and old private photos: test idempotent imports and photo conversion.

### Task 1: Data model, import and safe rendering

Files: migrations/0003_content_admin.sql, scripts/import-content.mjs, src/lib/cms/{schema,store,seed,render}.js, tests/cms-content.test.js.
Interfaces: documents `{id,type,data,draftRevision,publishedRevision,publishedData,archived,sortOrder}`; `listRecords(db,{type,admin})`, `getRecord(db,id,{admin})`, `saveRecord(db,input)`, `publishRecord(db,id,revision)`, `archiveRecord(db,id,revision,archived)`.
- [x] Write failing tests for private draft vs published snapshot, CAS conflicts, safe Markdown/links and non-overwriting seed import.
- [x] Run tests, observe missing behaviour, implement additive schema, storage and deterministic seed extraction from current content/pages.
- [x] Run green suite; commit.

### Task 2: Sessions, content and media endpoints

Files: src/lib/cms/auth.js, src/lib/cms/media.js, src/pages/api/admin/*, src/pages/media/[id].ts, tests/cms-auth.test.js, tests/cms-media.test.js.
Interfaces: `requireAdmin(request,env)`, code request/verify/logout/session handlers; authenticated record CRUD/action APIs; media upload/read with publication checks.
- [x] Write failing tests for wrong origin, replay/expiry/limits/session revocation and media access.
- [x] Implement secure email-code challenges, hashed opaque sessions, validated private R2 upload/read, content APIs and no-store previews.
- [x] Run green suite; commit.

### Task 3: Runtime public website

Files: astro.config.mjs, package.json, wrangler.toml, src/middleware.ts, src/pages/api/contact.ts, src/pages/api/reviews.ts, src/pages/sitemap.xml.ts, public page/layout components.
Interfaces: runtime env in Astro locals; public pages consume only `publishedData`, admin preview consumes authenticated draft.
- [ ] Write failing integration checks for retained routes, dynamic metadata, sitemap exclusions and missing records.
- [x] Install compatible adapter; port retained functions, render all existing pages from published D1 records with safe bodies; preserve static assets and enquiries.
- [x] Build/test with Wrangler Pages locally; commit.

### Task 4: Full admin editor and sharing

Files: src/pages/admin/index.astro, src/scripts/admin/{index,editor,sharing}.js, src/styles/admin.css; remove Decap client and replace /owner with redirect.
Interfaces: cookie-authenticated APIs from Task 2; forms match schema field definitions; preview route uses same public rendering.
- [x] Exercise sign-in and editing through isolated service fixtures; verify saved drafts and public versions differ.
- [x] Build page tabs, section forms, collection ordering/archive controls, photo uploads, previews, conflict/unsaved handling, read-only reviews and retained share exports.
- [x] Run desktop/phone browser checks and suite; commit.

### Task 5: Review, migrate and publish

Files: README.md, docs/superpowers/plans/2026-12-02-full-website-admin-progress.md, deployment configuration.
- [x] Request independent whole-change review; fix important findings with regression tests.
- [x] Back up D1, retain current deployment, provision private R2, apply additive migrations/import without overwriting authored content; configure designated email.
- [x] Run production build, tests and Cloudflare runtime checks, publish to existing project and verify actual live pages/admin/API privacy.
- [x] Record real vs fixture verification, remaining Google setup and recovery procedure; report live admin link.

Execution ruling: the user's “implement it please” approves execution of the reviewed design without another plan-selection round. Implement inline; one independent whole-change reviewer at the end. Provisioning an admin recipient waits for the pending email answer.

Production email deliverability remains blocked by unverified Resend sending domain. See progress ledger; fixture sign-in is verified, production sign-in is not.

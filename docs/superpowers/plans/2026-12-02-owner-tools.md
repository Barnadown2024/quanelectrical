# Owner Tools Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for inline implementation and a final independent code review.

**Goal:** Implement the owner mockup and automatically display Google reviews on the live website.

**Architecture:** Keep Astro static pages and Cloudflare Functions. Use existing GitHub OAuth and atomic repository commits for owner content, plus an official server-side Google Places integration for reviews. Preserve the current live hosting and audience.

**Tech Stack:** Astro, browser JavaScript, GitHub REST API, Cloudflare Pages Functions, Node test runner.

**Spec:** docs/superpowers/specs/2026-12-02-owner-tools-design.md

## Global Constraints

- Owner handles projects, text and photos only; reviews are automatic and read-only.
- Preserve source media, unrelated changes, existing site audience and Cloudflare Git deployment.
- Do not persist OAuth tokens in browser storage or expose Google secrets.
- No draft content in public pages; no fake publication or social-posting success.
- Social sharing has both platform icons and names.

## Review Focus

- OAuth mismatched state/origin must fail before token exposure.
- Concurrent project changes must fail without overwriting newer content.
- Draft entries and malicious field values must not leak or execute.
- Google outages/missing credentials must retain an honest source-link fallback.
- Phone uploads, Unicode, empty galleries and image export must work without data loss.

### Task 1: OAuth and project persistence

- [x] Add failing Node tests for state mismatch, callback origin restriction, project validation and conflict-safe GitHub commits.
- [x] Implement OAuth state cookie/handshake and a browser GitHub content adapter with atomic image/project commits.
- [x] Run tests; verify unauthorized users cannot publish; keep credentials in memory.

### Task 2: Owner dashboard and public galleries

- [x] Extend project schema and CMS compatibly; fix body field.
- [x] Implement the responsive branded owner dashboard, real file uploads, drafts, editor and preview using the persistence adapter.
- [x] Filter drafts from all public routes, use project galleries and optional featured homepage entries.
- [x] Verify actual Markdown round trips and public draft exclusion with integration checks and production build.

### Task 3: Social tools

- [x] Wire actual published project URLs, sharing channels and caption preparation.
- [x] Generate square/portrait/Story PNGs from project cover photos; preview before save.
- [x] Browser-check generated dimensions, phone layouts and no unintended sends.

### Task 4: Automatic Google reviews

- [x] Write failing tests for Google response normalization, attribution, missing credentials and upstream errors.
- [x] Implement server-side Places request with fixed business ID/configuration, no review persistence, and honest status responses.
- [x] Replace manual homepage testimonials with progressive automatic review display and source links; remove review-editing controls from owner/CMS.
- [ ] Verify with controlled responses and the actual Google key when available; document missing one-time configuration precisely.

### Task 5: Review and delivery

- [x] Run test suite and build; independently review security and content/publishing paths.
- [x] Publish to the existing Cloudflare website and verify the actual live page and API status.
- [ ] Finish the separately shareable concept and provide the live owner and mockup URLs with any remaining setup limitation.

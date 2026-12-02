# Original Admin Mockup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Apply the user's original mockup across the real Admin, including Projects and Sharing.
**Architecture:** Retain existing client DOM editor and CMS endpoints. Add focused dashboard/icon utilities and sharing artwork renderer; style the common shell and editors with the selected reference's layout.
**Tech Stack:** Astro 5, vanilla browser JS/CSS, Cloudflare D1/R2.
**Spec:** docs/superpowers/specs/2026-12-02-admin-mockup-design.md

## Global constraints
- Preserve email-code login, private drafts/media, CAS revisions, source URLs and all current content.
- Share/export published data only; never send a social post automatically.
- No new dependencies or paid integrations. Keep icons plus labels.
- Existing feature checkout is retained; unrelated backups and nested mockup repository are untouched.

## Review focus
- Published projects with unsaved drafts remain shareable only using their published snapshot.
- Archived items remain recoverable and do not inflate active counts.
- Mobile navigation must expose all eleven modules without page overflow.
- Changing photo/project/format during image loading cannot export stale artwork.
- Empty projects/photos and long titles/captions remain usable.

### Task 1: Common Admin shell, editor and Projects
- [x] Add failing behavioral tests for project filter/count semantics using published and draft revisions and archived records.
- [x] Implement dashboard model, accessible icon utility and photo-led project cards with callbacks into existing save/archive/preview behavior.
- [x] Replace Admin shell/style with reference sidebar/topbar and restyle generic editors; group project fields/photos with live draft summary preview.
- [x] Verify tests, build and real local browser navigation/forms at desktop and 390px.

### Task 2: Sharing composer
- [x] Add failing behavioral tests for selecting published share data and artwork format contracts.
- [x] Implement mockup-style channel/caption/link controls and live canvas preview using bounded crops and safe text wrapping; verify ID/revision before copy/share/download.
- [x] Verify project/platform/format/photo changes, empty state, real PNG dimensions and unchanged draft privacy.

### Task 3: Review and publication
- [x] Run full tests/build/runtime checks; fresh independent review of entire change and fix important findings.
- [x] Deploy existing Pages project, verify actual authenticated Admin and public website, commit/push source and retain verification record.

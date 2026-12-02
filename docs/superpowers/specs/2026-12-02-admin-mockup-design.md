# Restore the original Admin mockup design

The user's chosen visual reference is `mockups/quan-owner-demo/template.html`. They explicitly requested its implementation, then expanded the request to the entire Admin. Treat that existing mockup as the approved design; do not make them approve a replacement concept.

Use the existing Astro/Cloudflare application, real D1 records, email sessions and R2 media. Apply the mockup's navy sidebar, amber active navigation, white top bar, pale background, rounded white panels, typography and spacing throughout Admin. Include all existing modules and signed-out login. On phones, keep all module navigation accessible with a compact scrolling navigation bar.

Projects: introductory banner, true portfolio/published/draft counts, All/Published/Drafts/Archived filters, large cover-photo cards with location/type/photo count and Edit/Share/Preview/archive actions. Preserve draft separation and restore controls. Editors throughout Admin get clear module headings, grouped fields, a useful live content preview and existing Preview/Save draft/Publish actions. Project photo controls and safe uploads remain functional.

Sharing: adopt the mockup's two-column composer: labelled project selector, icon-and-label platform choices, contextual guidance and main share action, copyable project URL, editable caption, branded visual post preview, selectable photograph and Square/Portrait/Story formats, and actual PNG download. Use published snapshots only, recheck public ID/revision before sharing/export, handle empty/no-photo states honestly, cancel stale asynchronous image generation. Keep captions when changing platform/format/photo. No automatic social posting or outgoing messages.

Approach: port the selected mockup presentation onto the working Admin components. A CSS-only reskin cannot deliver its card/filter/composer behavior; replacing storage/auth with the mockup's browser-local simulation would lose the live CMS. Neither is appropriate. Keep data/API contracts unchanged and publish to the existing site after checks. No external fonts, assets, subscriptions or dependencies required. Public website/review content remains intact.

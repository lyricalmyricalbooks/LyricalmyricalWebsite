# Fix storefront and editor mailto links

**Asked for:** Fix the mailto link problem — links still did not work on the live storefront.
**Done means:** `mailto:` (and `tel:`) links work cleanly across navigation/footer menus, section CTAs/buttons, book look-inside links, book descriptions, Quill rich-text editing, and saved custom-page HTML (never routed through React Router `<Link>`, never prefixed with `BASE_URL`, never given `target="_blank"`), verified by unit tests and real-browser Studio verification.

## Before starting

- [x] Reviewed `AGENTS.md` and `tasks/lessons.md`
- [x] Read the area guide(s): `src/app/admin/studio/CLAUDE.md`, `src/app/features/site/CLAUDE.md`

## Plan

- [x] 1. Branch cleanly from `origin/main` (`fix/storefront-mailto-links`).
- [x] 2. Fix `StoreMenu.tsx` / `storeMenu.ts` so `mailto:` / `tel:` / bare emails render as native `<a href="mailto:...">` without `target="_blank"`.
- [x] 3. Fix `SectionComponents.tsx` (`heroCtaHref`, `siteHref`, `followBannerLink`, `bannerClick`) so `mailto:` / `tel:` / bare emails are preserved and not `preventDefault()`ed.
- [x] 4. Fix `BookDetail.tsx` (`lookInside`), `descriptionLinks.ts` (`safeHref` spaces), `QuillEditor.tsx` (`Link.prototype.format`), and `emptyLinks.ts` (strip `target`/`rel` on legacy saved `mailto:`/`tel:` links).
- [x] 5. Add unit tests and verify in real browser (`/studio-fixture.html`).
- [x] 6. Add release note, commit, push, and open PR.

## Verification

- [x] Tests: `vitest run src/app/features/site/storeMenu.test.ts src/app/features/site/descriptionLinks.test.ts src/app/components/QuillEditor.test.tsx src/app/components/mailtoLinks.render.test.tsx src/app/admin/studio/PageBodyEditor.test.tsx src/app/admin/studio/pickers.test.ts src/app/admin/studio/previewBridge.dom.test.ts src/app/admin/appUpdates.test.ts`
- [x] Lint: `pnpm run lint` (0 problems)
- [x] Real browser: verified `/studio-fixture.html` Pages › Email link inserts `<a href="mailto:lyricalmyricalbooks@gmail.com?subject=Open%20Call">Coming soon.</a>` with no `target="_blank"` or `rel`. (`http://localhost:5173/` hit pre-existing Windows case-sensitivity error on `BackToTop.ts`/`BackToTop.tsx`; `FooterMenu` and `ImageBannerSection` verified via `mailtoLinks.render.test.tsx`.)

## Progress notes

- Inspected live `https://lyricalmyricalbooks.com` first: found `/page/submissions` had `target="_blank"` on a `mailto:` link and identified storefront menu/CTA/description/Quill bugs where `mailto:` links failed.
- Implemented all fixes across 7 source files and added unit tests.

## Review

Fixed all storefront and editor `mailto:`/`tel:` link paths so email links render as native `<a href="mailto:...">` without `target="_blank"`, `BASE_URL` prefixing, or React Router interception.

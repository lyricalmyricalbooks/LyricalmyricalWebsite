# Weekly SEO, speed and accessibility audit — 2 December 2026

**Asked for:** the scheduled weekly audit: measure the live shop, fix up to three small problems, auto-merge when green.
**Done means:** live numbers recorded against 25 November, up to three behaviour-preserving fixes merged, bigger items in issues.

## Before starting

- [x] Reviewed `tasks/lessons.md` (verify visible changes with `/run-lyricalmyrical`; add SEO wording, never replace it)
- [x] Read `CLAUDE.md`, `AGENTS.md`, `docs/SEO_CRAWLABILITY.md`, `src/app/features/site/CLAUDE.md`

## Plan

- [x] 1. Measure live (8 pages × desktop/phone: LCP/CLS/TBT, axe 4.10.3, head tags; 32 sitemap URLs raw HTML; checkout + bag keyboard)
- [x] 2. Fix: page title already ending with the shop name got it twice (`/page/book-fairs`) → `formatPageTitle` in `lib/seo.ts`
- [x] 3. Fix: empty link `<a> </a>` in the About page text (axe `link-name`, serious) → `unwrapEmptyLinks` on custom page body
- [x] 4. Fix: missing-book view had no shop header/footer (#914 part 2, axe `region`) → wrapped in `StoreChrome surface="page404"`, `<main>`

## Verification

- [x] Tests: `pnpm test` plus new tests (seo.test.tsx, emptyLinks.test.ts, BookDetail.pending.test.tsx)
- [x] Typecheck and lint
- [x] `vite build`
- [x] Screenshots of `/books/nope-xyz` and `/page/about` desktop and phone (run-lyricalmyrical)

## Review

See the PR body for the before/after table.

# Weekly SEO, speed and accessibility audit — 23 December 2026

**Asked for:** the scheduled weekly audit: measure the live shop, fix up to three small problems, merge when green.
**Done means:** live numbers recorded against 2 December, up to three behaviour-preserving fixes merged.

## Plan

- [x] 1. Measure live (7 pages + bag + checkout, desktop and phone; 32 sitemap URLs raw HTML; keyboard)
- [x] 2. Fix: the full Firebase SDK loaded on every shop page since PR #955 → chunk groups in `vite.config.ts`
- [x] 3. Fix: no main landmark on section-built custom pages, wishlist, tracking and account (#714)
- [x] 4. Fix: the bag button's spoken name left out the item count (axe `label-content-name-mismatch`)

## Verification

- [x] `pnpm test`, typecheck, lint, `vite build`, full prerender build
- [x] Old and new builds compared in Chromium: same layout, landmarks, slow-phone timings
- [x] `scripts/storefront-smoke.mjs` against the build; Studio browser checks

## Review

See the PR body for the before/after table.

# Reliability round 2: lists that quietly stop at a fixed number (4 Dec 2026)

Plan: `/mnt/project-files/reliability/shop-reliability-plan-2026-12-04.md`, round 2.

- [x] One paging helper (`admin/readAllPages.ts`) that keeps reading until a page comes back short; tested.
- [x] Marketing opt-outs and the "subscribed" check (Customers screen + export): read in full (was 10,000 each).
- [x] Overview mailing-list figures: every subscriber (was the newest 5,000; docs without `subscribedAt` were also left out).
- [x] Back-in-stock sign-ups: every sign-up on the Overview (was 2,000) and per book in Inventory (was 1,000).
- [x] Customer notes: read in full (was 10,000).
- [x] Daily traffic for long ranges: paged, so "all time" keeps reaching today after ~4.4 years (was 1,600 days, oldest first).
- [x] Guard test `admin/fixedCaps.test.ts`: fails on any `limit(1000+)` in shop/admin code.
- [ ] Not done on purpose: clearing old back-in-stock sign-ups. A sign-up stays to re-notify on the next restock
      (`backInStockSweep` only flips `restockPending`), so deleting them changes behaviour; left for a decision.
- Reviews stay at the newest 200: the counts and average already come from the server.

## Verification
- `vitest` for readAllPages, fixedCaps, dailyTrafficCache, adminApiImports; full `src` suite (3249 tests pass; the
  2 files that load `functions/` code fail only because `functions/node_modules` isn't installed in this worktree).
- `pnpm run typecheck`, `pnpm run lint`: clean.
- Nothing visible changes until a list passes its old cap, so no screenshots.

## Review
Smallest change that removes every fixed cap of 1,000+ in the browser code, with a guard so a new one can't creep
back in. Cost: the Overview and Customers screens now read the whole mailing list instead of stopping at 5,000/10,000,
which is the point; at today's size it is the same number of reads.

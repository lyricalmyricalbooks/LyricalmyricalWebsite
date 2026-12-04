# Reliability round 6: make sure it still works a year from now

**Asked for:** "okay do all 7 rounds" (Julian, 4 Dec 2026), round 6 of `/mnt/project-files/reliability/shop-reliability-plan-2026-12-04.md`.
**Done means:** the shop's checks run with the clock moved ahead (a year, two, New Year's Eve), the date rules are pinned
across New Year, week 53, daylight saving and leap day, and every real date bug found is fixed.

## Before starting

- [x] Reviewed `tasks/lessons.md`
- [x] Read `functions/CLAUDE.md`, `src/shared/CLAUDE.md`, `src/app/admin/CLAUDE.md` (Analytics: traffic stays on UTC keys)

## Plan

- [x] 1. `src/app/lib/yearAhead.test.ts`: weekly summary weeks (week 53, DST, Sunday evening), Toronto day on NYE in
      every copy of the rule, discounts / sales / gift cards / pre-orders on NYE, leap day and far dates, Overview
      ranges on 1 January and leap day, digest ages, theme schedule, refund watch, backup pruning, exchange-rate
      freshness, cart pruning.
- [x] 2. `pnpm run test:year-ahead` (`scripts/vitest.year-ahead.config.ts` + `scripts/shiftedClock.ts`): the whole suite
      with the clock moved (`CLOCK_SHIFT_DAYS`, `CLOCK_AT`), including the vm contexts server tests load index.js in.
- [x] 3. Fix what it finds (smallest change each).

## Verification

- [x] `pnpm test`: 638 files, 4420 tests pass
- [x] `pnpm run test:year-ahead` at +365 days, +730 days and `CLOCK_AT=2026-12-31T23:30:00-05:00`: all pass
- [x] `pnpm run typecheck`, `pnpm run lint`: clean
- [ ] Screenshots: no visible change apart from export file names and the email footer year (nothing to shoot)

## Review

Found by the moved clock and fixed:
- **Three tests that would have failed in real CI soon**, each pinned to a fixed date: the book editor's "Scheduled"
  sale badge (start date 2026-12-10, would fail from 10 Dec 2026), the Overview's "waiting to ship" pre-order check
  (release 2027-01-01) and the Stripe refund watch (paid 2026-10-01, outside the 120-day watch from late January 2027).
  The first and last now use dates relative to today.
- **`queueOf` / `awaitingRelease` ignored the `now` the Overview passed** (`toFulfil`, `orderTodos`): they read the wall
  clock for pre-order release. Both take an optional `now` now (default unchanged), so the Overview counts consistently.
- **Email footers used the server's UTC year**: on New Year's Eve after 7 pm Toronto, emails said next year. `shopYear()`
  (Toronto) in `functions/emailTheme.js` and its admin mirror.
- **Export file names used the UTC date**: an evening export was named after tomorrow (on 31 Dec, next year). Orders,
  Customers, Inventory, Catalog and Backups & export now use the Toronto day (`shopDayKey`).

Checked and left alone on purpose:
- `analytics/<date>` traffic and webhook revenue counters stay on UTC days: `firestore.rules` pins those ids and the
  Overview already shifts for it (`trafficShift`); sales figures come from orders on Toronto days. Changing the keys
  would split a day's counts at the switch. The Monday summary's visit line reads those UTC docs (a few evening hours
  off, as before).
- Discounts, gift cards, sales, pre-orders, weekly weeks and Overview ranges were already on Toronto days.

Not in CI: the full moved-clock run takes about 6 minutes, so round 7's weekly scheduled check is the place to run it.

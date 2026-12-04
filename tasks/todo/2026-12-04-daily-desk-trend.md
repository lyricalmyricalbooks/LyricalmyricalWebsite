# Richer Trend card at the top of the Daily desk

**Asked for:** "have this also at the top of daily desk, make it more useful and more features" (screenshot of the Trend card, visitors line flat at zero)
**Done means:** the Trend card opens the Daily desk with more figures and reading aids, and the flat visitors line is fixed at its cause.

## Before starting

- [x] Reviewed `tasks/lessons.md` (design bar, calm v4, short copy, screenshots with /run-lyricalmyrical, merge when green)
- [x] Read the area guide: `src/app/admin/CLAUDE.md` › Analytics ("never draw a zero for a signal that was never recorded")

## Plan

- [x] 1. Reproduce the flat line on the live Overview (owner's Chrome, read only): Google answers every date for both ranges, zero-filled; the period-before list overwrote this period's days with 0.
- [x] 2. Fix `googleTraffic.visitsOn` (keep the larger figure per day) + regression test.
- [x] 3. Move the Trend card into its own component (`OverviewTrend.tsx`), at the top of the Daily desk under Needs you.
- [x] 4. Add: six figures, per day / best day / before, y-axis values, crosshair tooltip (pointer, touch, arrow keys), comparison toggle in the legend, remembered choice, gaps before the shop counter started, honest empty states.
- [x] 5. Lead story, sources and top titles share one row below the figures.

## Verification

- [x] Tests: new `niceTicks`, `smoothPath` bounds, `trendPoints` gaps, Google zero-fill regression
- [x] Typecheck and lint
- [x] Behaviour diffed against `main` (sample data, same page before/after)
- [x] Screenshots: desktop, phone, night, hover, comparison off

## Review

The flat line was a data bug, not a drawing bug: every Google-connected range showed it. Fixed in the browser, so no
Functions deploy is needed.

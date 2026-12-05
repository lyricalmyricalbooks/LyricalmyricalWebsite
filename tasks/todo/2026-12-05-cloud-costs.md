# Cloud costs: one tick for the website's scheduled jobs (5 December 2026)

Plan: https://claude.ai/artifact/PAzVTPpyHsyd7frq76zfme (approved by the owner 5 December 2026, fixes 2 and 3 for this repo).

- [x] `functions/tick.js`: one five-minute scheduled function runs the seven light sweeps at their own times (state in `systemStatus/tick`).
- [x] `onSchedule` in index.js/scheduledJobs.js registers with the tick; backup, image sweep and healthWatch stay real schedules.
- [x] Deploy retires the seven old scheduled functions after the tick is live (the deploy has no `--force`).
- [x] Deploy clears unused secret versions (`functions:secrets:prune`, best effort).
- [x] Tests: `tick.test.js` (schedule parsing, catch-up, wiring), healthWatch/r2Reports updated; functions suite green.
- [ ] After merge: check Deploy Firebase ran both new steps and `tick` logs "tick ran:" at the next due job.

## Review
Cloud Scheduler goes from 10 jobs to 4 (about CA$0.60 a month less) and old secret versions stop being billed (about CA$0.70).
No shopper-facing or SEO change: the same jobs run at the same times, inside one function.

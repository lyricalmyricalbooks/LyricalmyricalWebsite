# Reliability round 7: catch the next problem early

**Asked for:** "okay do all 7 rounds" (the 4 Dec 2026 plan, `/mnt/project-files/reliability/shop-reliability-plan-2026-12-04.md`, round 7).
**Done means:** the live shop is checked every week even without changes; the Monday email lists last week's problems;
the first Monday of January carries a yearly check-up.

## Before starting

- [x] Reviewed `tasks/lessons.md` (ship early; release-note file per PR; verify what the owner sees)
- [x] Read `.github/CLAUDE.md` (keep-alive, no cancelled runs) and `functions/CLAUDE.md` (email rules)

## Plan

- [x] 1. `.github/workflows/weekly-check.yml`: Monday 6:23 AM Toronto + manual; Functions load, `pnpm test`, typecheck,
      storefront smoke with `SMOKE_URL` = `SITE_URL` (else web.app). On failure, open or comment on one "Weekly check failed" issue.
- [x] 2. Add it to `keep-refresh-alive.yml` so GitHub's 60-day rule can't switch it off; note in `.github/CLAUDE.md`.
- [x] 3. `functions/weeklyProblems.js` (pure): problems from clientErrors, emailLog, emailOutbox, systemStatus/backup and,
      when present, systemStatus/health and systemStatus/jobs (round 1). Section omitted when empty; count in the subject.
- [x] 4. January check-up: `isJanuaryCheckup` (first 7 days of January, Toronto) adds a checklist to the Monday email;
      with the summary switched off it still goes out alone (`sendCheckupEmail`).
- [x] 5. `readWeeklyProblems` in index.js: bounded reads (100 / 1000 / 100 docs + 3 status docs), each failure skipped.

## Verification

- [x] Tests: `functions/weeklyProblems.test.js` (problems, window, escaping, Toronto New Year's Eve, one check-up a year for
      2027–2032, subject); weekly summary, PDF, r2Reports, hostingConfig and claudeGuides tests pass
- [x] Full `pnpm test`: 4403 passed; the only failures were Studio/storefront UI tests timing out under parallel load,
      which pass when run alone (untouched by this change)
- [x] Typecheck and lint: clean. `functions/index.js` loads (41 functions)
- [x] Email rendered and screenshotted: `/mnt/project-files/reliability/round-7/weekly-email-{desktop,phone}.png`
- [ ] The workflow only proves itself on its first real run (Monday, or Run workflow by hand)

## Review

- Reads are small and bounded, run once a week; a missing or failing record is skipped, never fails the email.
- The new section reuses the summary email's own inline style (the Monday email doesn't use the slip theme).
- Left for Julian: nothing to set up. The issue on failure uses the default token.

# Faster checks and merges

**Asked for:** "optimize the github setup for all 3 repos, cut timing to merge, etc"
**Done means:** a pull request runs only the checks its files can affect, on fewer machines, and one check (`ready to merge`) says when it is safe to merge.

## Before starting

- [x] Reviewed `AGENTS.md` and `tasks/lessons.md` (relevant lesson: merge once every check is green)
- [x] Read the area guide: `.github/CLAUDE.md`

## Plan

- [x] 1. Follow each browser check's page imports to decide which checks a change needs (`.github/scripts/`)
- [x] 2. Studio browser checks: four at a time, two machines instead of three
- [x] 3. Studio controls audit: three parts per machine, two machines instead of four
- [x] 4. One gate job instead of two summary jobs
- [x] 5. Notes files keep both sides when main is merged into a branch (`.gitattributes`)

## Verification

- [x] Tests, typecheck and lint
- [x] Both Studio checks, on GitHub (parts of each were also run locally)
- [ ] Before and after times read from real runs

## Review

- A pull request ran 14 machines before and 10 with every check on. One that touches no Studio or shop page runs far fewer.
- The first full run failed one control, Checkout background: three audit parts share a machine, and the checkout page
  wasn't drawn yet when the control was tried. The audit now waits for the page's own code. Slowing that code by
  9 seconds made the old audit fail the same way and the new one pass.
- Times on ordinary pull requests are still to be read once this is on main.

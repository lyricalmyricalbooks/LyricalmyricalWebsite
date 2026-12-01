# Skill for running and driving the shop

**Asked for:** `/run-skill-generator go`: a skill that lets a future agent build, launch and drive this app.
**Done means:** `.claude/skills/run-lyricalmyrical/` holds a SKILL.md and a driver that were run end to end in a fresh
cloud container, with screenshots looked at.

## Before starting

- [x] Reviewed `tasks/lessons.md` (relevant: verify with screenshots; pnpm install --frozen-lockfile)
- [x] Read CLAUDE.md › Verification (storefront smoke, Studio fixture, CHROMIUM_PATH)

## Plan

- [x] 1. Install, start the dev server, confirm the live catalog is readable from the container
- [x] 2. Driver: `shot` / `flow` / `eval`, phone and dark flags, reuse or start Vite
- [x] 3. Cover the storefront, checkout up to Pay, Studio fixture and admin (`?debug=true`)
- [x] 4. SKILL.md with only commands that ran, plus the gotchas hit on the way

## Verification

- [x] `pnpm test`: 629 files, 4,347 tests pass
- [x] Storefront smoke against the dev server passes; one Studio check (`STUDIO_ONLY=zoom`) passes
- [x] Every SKILL.md command re-run from a fresh shell (dev server killed, shots folder emptied)
- [x] Screenshots read: home, phone book page, bag, checkout, Studio, admin Orders and Settings (light and dark)

## Review

Shipped as agent tooling only: no product code changed. Obstacles found: the repo's Playwright wants a browser build
the container lacks (use `/opt/pw-browsers/chromium`), the admin's night mode is a saved setting rather than the
browser's colour scheme, and `?debug=true` shows the admin shell but private data panels show their error states.

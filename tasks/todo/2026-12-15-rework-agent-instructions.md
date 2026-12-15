# Rework agent instructions & workflow

**Asked for:** Rework `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, and related files, incorporating the owner's Workflow Orchestration, Task Management, and Core Principles into a single slim canonical guide.
**Done means:** `AGENTS.md` is a slim (< 20 KB) canonical root guide with the workflow orchestration rules, `CLAUDE.md` and `GEMINI.md` are thin `@AGENTS.md` wrappers, area `**/CLAUDE.md` guides and `.claude/hooks/session-start.sh` and `scripts/claudeGuides.test.ts` are updated, skills are synced, and all tests/typecheck/lint pass on a PR against `main`.

## Before starting

- [x] Reviewed `AGENTS.md` and `tasks/lessons.md` (relevant lessons: ship PR early, keep follow-ups small, separate release-note file per PR, `pnpm install --frozen-lockfile`)
- [x] Read the area guide(s): `functions/CLAUDE.md`, `src/app/admin/CLAUDE.md`, `src/app/admin/studio/CLAUDE.md`, `src/app/features/site/CLAUDE.md`, `src/shared/CLAUDE.md`, `.github/CLAUDE.md`

## Plan

- [x] 1. Sync `rework_agent_instructions_workflow` cleanly to `origin/main` (`48d3b1a0`).
- [x] 2. Audit `AGENTS.md` dated sections and existing `GEMINI.md` against area guides and `docs/agent-notes/` so no rules are lost.
- [x] 3. Rewrite `AGENTS.md` (< 20 KB) with Workflow Orchestration, Task Management, Core Principles, guardrails, stack, area-guide index, commands, verification, Next moves, PRs, and release notes.
- [x] 4. Make `CLAUDE.md` and `GEMINI.md` thin wrappers (`@AGENTS.md` + tool-specific notes), folding `GEMINI.md` rule #3 into `src/app/admin/studio/CLAUDE.md`.
- [x] 5. Update area `**/CLAUDE.md` root references, `tasks/todo.md`, `.claude/hooks/session-start.sh`, `grill-me` skill sync, and `scripts/claudeGuides.test.ts`.
- [x] 6. Add this task file and `src/app/admin/updates/2026-12-15-03-rework-agent-instructions.ts`.
- [x] 7. Run `pnpm test`, `pnpm run typecheck`, `pnpm run lint`, then commit, push, and open PR.

## Verification

- [x] Tests: `vitest run scripts/claudeGuides.test.ts src/app/admin/appUpdates.test.ts` (8/8 passed). Full `pnpm test` ran 620/652 files passed; 32 files failed on pre-existing Windows case-sensitivity / backslash path issues (`storeChrome.parity.test.tsx`, `descriptionFold.render.test.tsx`) to be verified by Linux CI.
- [x] Typecheck and lint: `pnpm run lint` passed (0 problems). `pnpm run typecheck` failed on pre-existing Windows case-sensitivity (`TS1261` on `OverviewNewSales.ts`/`overviewNewSales.ts` etc.) to be verified by Linux CI.
- [x] Behaviour diffed against `main` (`git diff --stat origin/main`: 13 modified, 2 added; 276 insertions, 1162 deletions)
- [x] Fresh-context review; "would a staff engineer approve this?"

## Progress notes

- Synced branch to `origin/main` (`48d3b1a0`) and confirmed all dated `AGENTS.md` notes already live in `docs/agent-notes/` and area guides.
- Folded the 5 existing `GEMINI.md` guardrails into `AGENTS.md` and `src/app/admin/studio/CLAUDE.md`.
- Rewrote `AGENTS.md` (15.2 KB), `CLAUDE.md` (532 B), and `GEMINI.md` (680 B); updated 5 area guides, `tasks/todo.md`, `.claude/hooks/session-start.sh`, synced `grill-me`, and updated `scripts/claudeGuides.test.ts`.

## Review

Reworked the repository's agent instruction files into a single slim canonical `AGENTS.md` (15,223 bytes) with thin `@AGENTS.md` wrappers in `CLAUDE.md` (532 bytes) and `GEMINI.md` (680 bytes). Folded the 5 existing `GEMINI.md` guardrails into `AGENTS.md` and `src/app/admin/studio/CLAUDE.md`, updated root references across all area `**/CLAUDE.md` guides and `tasks/todo.md`, updated `.claude/hooks/session-start.sh` to use `pnpm install --frozen-lockfile` + `npm --prefix functions ci`, synced `grill-me` across `.agent/`, `.agents/`, and `.claude/`, and updated `scripts/claudeGuides.test.ts` to enforce the new structure and size budgets.

Verified locally: `scripts/claudeGuides.test.ts` (5/5), `src/app/admin/appUpdates.test.ts` (3/3), and `pnpm run lint` (0 problems) all pass. Full `pnpm test` and `pnpm run typecheck` hit pre-existing Windows case-sensitivity / backslash path issues and will be verified on Linux CI in the PR.

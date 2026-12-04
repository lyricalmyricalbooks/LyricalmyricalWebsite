# Reliability round 5: keep the building blocks current

**Asked for:** "okay do all 7 rounds" of the reliability plan (`/mnt/project-files/reliability/shop-reliability-plan-2026-12-04.md`), round 5.
**Done means:** the Functions run on a Node.js version Google supports past 2027, with a test that warns before the next
deadline; routine and GitHub Actions updates arrive monthly; Firebase SDK/CLI are on their newest same-major releases;
the Claude AI buttons survive a retired model name.

## Before starting

- [x] Reviewed `tasks/lessons.md` (relevant: frozen pnpm install, ship early, release note per PR)
- [x] Read the area guides: `functions/CLAUDE.md`, `.github/CLAUDE.md`, memory notes on Dependabot and the AI writer

## Plan

- [x] 1. Confirm Node 24 is GA for Cloud Functions (firebase-tools 15.32.1 runtime table: nodejs24 GA, deprecation
      2028-04-30; nodejs22 deprecation 2027-04-30). Move `firebase.json`, Functions `engines` (+ lock) and every
      workflow `node-version` to 24; CLAUDE.md layout line.
- [x] 2. `scripts/runtimeSupport.test.ts`: runtime = engines = workflows, and fails 120 days before the runtime's
      deprecation date.
- [x] 3. Dependabot: monthly grouped minor/patch for both npm folders, monthly grouped GitHub Actions; no blanket
      major ignore (it would also block security fixes); vitest/vite major ignores kept.
- [x] 4. `firebase` 13.1.0 → 13.4.0 (exact pin kept), `FIREBASE_TOOLS_VERSION` 15.32.1 → 15.38.1 in all three
      workflows (hostingConfig test keeps them equal) and the rules-emulator recipe.
- [x] 5. Claude: on a 404 for the model, `callClaude` asks Anthropic's model list for the newest same-family model,
      remembers it per instance, retries once; cost uses the family's price. Tests added.
- [x] 6. Artifact Registry cleanup: already set by Deploy Firebase's best-effort `functions:artifacts:setpolicy`
      step (3 days). Nothing to add.

## Verification

- [x] Tests: `pnpm test`
- [x] Typecheck and lint: `pnpm run typecheck`, `pnpm run lint`
- [x] `pnpm run build`; `require('functions/index.js')` loads
- [ ] First real Deploy Firebase run on Node 24 (only the deploy proves the runtime change)

## Review

- Full vitest: 4402 passed; 4 timed out at 5 s while other jobs loaded the machine (Studio editor x3, product card
  parity) and all pass when re-run on their own. Typecheck and lint clean. `vite build` passes; the prerender step
  needs the CI Chromium (this machine's Playwright browser is a different build, unrelated to this change).
  Functions load with `require`.
- firebase 13.4.0 adds packages (crashlytics, OpenTelemetry) to the lock but the shop imports only app, auth,
  Firestore, App Check and Storage, so they're tree-shaken; the shopper bundle checks pass.
- Node 24 is only proven by the first Deploy Firebase run after merge; if it fails, revert firebase.json and
  functions/package.json engines to 22 (the runtime test then reminds again in early 2027).

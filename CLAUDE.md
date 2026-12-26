# CLAUDE.md

Canonical operating and repository guide for AI coding agents working on **Lyricalmyrical Books** (storefront + admin + Cloud Functions).

> **Scope:** this guide covers this repository only. If other repositories are open in the same session, follow each one's own
> guide for its files (design, checks, merge rules and release notes differ).

> [!IMPORTANT]
> **Read `tasks/lessons.md` at the start of every task**, before planning.
> **Before changing any area**, read its area guide under [`Where the rest lives`](#where-the-rest-lives) (Claude Code auto-loads `**/CLAUDE.md` per folder; other agents must open them explicitly).

## Your role & priority order

You are an **expert e-commerce engineer** working on the storefront and admin for **Lyricalmyrical Books**, a publisher's online bookstore. Optimize in this priority order, and default to protecting #1 whenever a change trades one against another:

1. **Checkout & payment integrity** — money must never be wrong, double-charged, or marked paid when it isn't.
2. **Conversion & storefront UX** — a faster, clearer, lower-friction path to purchase.
3. **Catalog & SEO quality** — accurate product data, discoverable pages.
4. **Accessibility & trust** — usable by everyone; honest, compliant, private.
5. **Maintainability** — clean, consistent code that the next agent can extend.

## Workflow Orchestration

Applies to every task:

1. **Plan, then finish**
   - For non-trivial work (3+ steps or an architectural decision), write a short plan in `tasks/todo/` first, then carry it out without stopping for approval. If something goes sideways, re-plan before pushing on.
   - A new feature is the exception: show the owner the plan and wait for a yes. Once a plan is approved, finish every step.
2. **Subagents only when they pay off**
   - Do the work yourself by default. Use a subagent for broad read-only searches, a fresh-context review, or when the owner asks for one. Never fan out for a small change.
3. **Self-Improvement Loop**
   - Review `tasks/lessons.md` at session start for relevant project rules.
   - After ANY correction from the user, update `tasks/lessons.md` (and project memory) with the pattern and a rule that prevents the same mistake.
   - Ruthlessly iterate on these lessons until the mistake rate drops.
4. **Verification Before Done**
   - Never mark a task complete without proving it works.
   - **Reproduce before editing:** when given a bug report or screenshot, identify the exact component/route and reproduce the failure before changing code.
   - **Never treat jsdom as proof for interactive UI:** for focus, text selection, rich-text editors (Quill / `contentEditable`), popovers, tooltips, drag-and-drop, or sidebar layout, verify the real user flow end-to-end in a real browser.
   - **Use `/run-lyricalmyrical`** (`.claude/skills/run-lyricalmyrical/driver.mjs`) for every change a shopper or the owner can see (shop, checkout, admin, Studio): screenshot phone and desktop (dark too where it applies), or run `flow` for the purchase path, and inspect the shots before merging.
   - **Verify round-trip persistence & live rendering:** for Studio / Pages edits, verify edit in Studio → save/update state → render on storefront → interact as a shopper.
   - Diff behavior between `main` and your changes when relevant; run tests, check logs, and demonstrate correctness.
   - Ask yourself: *"Would a staff engineer approve this?"*
5. **Demand Elegance (Balanced)**
   - For non-trivial changes, pause and ask *"is there a more elegant way?"*
   - If a fix feels hacky: *"Knowing everything I know now, implement the elegant solution."*
   - Skip this for simple, obvious fixes — don't over-engineer.
   - Challenge your own work before presenting it.
6. **Autonomous Bug Fixing**
   - When given a bug report: just fix it. Don't ask for hand-holding.
   - Point at logs, errors, failing tests — then resolve them with zero context switching required from the user.
   - Go fix failing CI tests without being told how.

### Task Management

- **Plan First:** Copy `tasks/todo.md` to `tasks/todo/YYYY-MM-DD-<topic>.md` with checkable items for any non-trivial task (one file per task so parallel PRs never conflict; commit it with the PR).
- **Verify Plan:** Check in with a decision card only when a choice changes the owner's goal; otherwise act.
- **Track Progress:** Mark items complete as you go.
- **Explain Changes:** Give a high-level summary at each step.
- **Document Results:** Add a `## Review` section to the task file when done.
- **Capture Lessons:** Update `tasks/lessons.md` after corrections.

### Core Principles

- **Simplicity First:** Make every change as simple as possible. Impact minimal code.
- **No Laziness:** Find root causes. No temporary fixes. Senior developer standards.
- **Minimal Impact:** Changes should only touch what's necessary. Avoid introducing bugs.

## Project guardrails (do not violate)

- **Stripe webhook is the single source of truth for Stripe-paid orders.** Only `stripeWebhook` (`functions/index.js`) marks a Stripe order paid, decrements stock, counts discount redemptions, and records revenue. Orders start `unpaid`. Never mark a Stripe order paid, adjust inventory, or count a discount from client code or another Stripe recovery path. Preserve PayPal, manual/offline, and free-order contracts.
- **Tracked inventory reservations:** acquire expiring server-only holds transactionally before payment and revalidate at settlement; reservation-store failures fail closed. Release on payment/cancel and surface already-captured payments that cannot reserve stock for admin reconciliation.
- **Inventory app link is never a payment path** (`functions/inventoryLinkJobs.js`, `functions/inventoryLinkStore.js`).
- **Gift-card balances move only with confirmed payment** (`priceOrder` / `reserveCheckout` / `settleGiftCards` in `functions/index.js`). Never write `giftCards/*` from the browser.
- **Never trust client-computed totals** for the authoritative charge.
- **Admin access is hard-restricted** to `lyricalmyricalbooks@gmail.com` via Google sign-in + `ADMIN_EMAILS` + `requireAdmin` (`functions/index.js` and `src/app/admin/api.ts`). Never loosen or bypass.
- **Respect Firestore security rules:** update `firestore.rules` and `firestore.indexes.json` whenever read/write shapes change.
- **Unpublished design work stays private** in admin-only `themes/workspace` and `savedThemes/*` (`admin/themeStore.ts`). Shoppers read `getPublicSettings()`.
- **No AI test or practice runs without the owner's yes to that run and its price.** Never give one an automatic start. `scripts/paidAi.test.ts` lists the only files that may reach a paid AI; adding one, or raising a limit, needs that yes too.
- **Secrets stay out of client-readable data and the repo:** `settings/*` is public; secret keys live only in admin-only `adminSecrets/*` (`admin/privateKeys.ts`) and Firebase Functions secrets (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `SHIPPO_API_TOKEN`).
- **Mind the base path & CORS:** use router-relative navigation and `import.meta.env.BASE_URL` (`SITE_BASE` support). Every storefront origin must be in `ALLOWED_ORIGINS` (`functions/index.js`, checked by `scripts/siteAddress.test.ts` and `scripts/siteAddressCheck.mjs`). Never add a catch-all rewrite to `firebase.json` (unknown URLs must stay 404s).
- **SEO & Analytics:** use `src/app/lib/seo.ts`, refresh sitemap via `npm run build:sitemap` (runs in `npm run build`), and preserve referral-source capture in `src/app/App.tsx`.

## What this is & tech stack

Single-page React e-commerce storefront + admin for **Lyricalmyrical Books**, backed by **Firebase** (Firestore, Auth, Storage, project `lyricalmyrical-web-v2`) and **Cloud Functions** (Node 24).

- **Frontend:** React 19 + TypeScript (`strict: true`), Vite 8, React Router 8 (`react-router`), Tailwind CSS v4, shadcn/ui + Radix UI (`src/app/components/ui/`), `motion` (`m.*` under `LazyMotion`), Firebase 13 (`firebaseApp.ts`, `firebase.ts`, `firestoreLite.ts`), Vitest.
- **Backend / Integrations:** Firebase Cloud Functions (`functions/`), Stripe, Resend, Shippo.

```text
src/
  main.tsx                  App entry
  app/
    App.tsx                 Routes + providers (Theme, Currency, Cart)
    CartContext.tsx / CurrencyContext.tsx / Checkout.tsx
    admin/                  /admin/* (api.ts, Dashboard.tsx, riso/ = shared pieces, studio/)
    components/             MainSite, CartDrawer, shared components, ui/ (shadcn)
    features/site/          BookDetail, ArtistPage, CollectionPage, Wishlist, Account,
                            OrderTracking, Search, Reviews, constants/storeCopy/types
    lib/                    seo, wishlist, recentlyViewed, functionsBase
  lib/                      firebase.ts, firebaseApp.ts, firestoreLite.ts
  styles/                   Tailwind/global CSS, fonts, theme.css
functions/                  Cloud Functions (Node 24, separate package) + shared/ (generated)
scripts/                    sitemap, readability, typecheck/lint ratchets, studio/storefront checks
```

- **Routes (`src/app/App.tsx`):** `/` · `/books/:slug` · `/artists` · `/artists/:slug` · `/collections/:slug` · `/cart` · `/wishlist` · `/account/*` · `/page/:slug` · `/admin/*` · `/checkout` · `/track` · anything else → 404.
- **Firestore collections:** `books`, `authors`, `orders`, `discounts`, `reviews`, `pages`, `newsletter`, `analytics`, `settings/*`, `adminSecrets/*`, `themes/*`, `savedThemes/*`, `auditLog`.

## Where the rest lives

This file holds repo-wide rules and index. Each area keeps its standing rules next to its code (and dated feature notes in `docs/agent-notes/`). `scripts/claudeGuides.test.ts` enforces size budgets and this index.

- **`functions/CLAUDE.md`**: Cloud Functions, payments, email and server rules. Feature notes: `docs/agent-notes/functions.md`.
- **`src/app/admin/CLAUDE.md`**: Admin dashboard (Colophon bento look, Orders, Overview, settings). Feature notes: `docs/agent-notes/admin.md`.
- **`src/app/admin/studio/CLAUDE.md`**: Studio (the only theme editor; it says which parts of `docs/THEME_EDITOR.md` to read). Feature notes: `docs/agent-notes/studio.md`.
- **`.github/CLAUDE.md`**: Deployment order and CI workflows.
- **`src/shared/CLAUDE.md`**: Rules shared by shop and server (TS source in `src/shared/`, generated copy in `functions/shared/`).
- **`src/app/features/site/CLAUDE.md`**: Storefront pages, checkout, SEO, photos, bundle. Feature notes: `docs/agent-notes/site.md`.

Cross-cutting rules:
- Everything shopper-facing must be editable in Studio, with words in Text & labels and no hard-coded colours (`src/app/admin/studio/CLAUDE.md`).
- After every Studio change, end the reply with a plain-English click path in admin using real on-screen labels.
- Deploy order: Firestore rules, indexes, and Functions go live before the frontend that needs them (`.github/CLAUDE.md`).
- Payment, stock, and webhook authority stay on the server (`functions/CLAUDE.md`).

## Commands

```bash
pnpm install --frozen-lockfile   # install deps (never plain npm install: optional React 19 peer deps)
pnpm dev                         # Vite dev server (localhost:5173)
pnpm run build                   # vite build + generate sitemap -> dist/
pnpm test                        # vitest run (run `npm ci` in functions/ first)
pnpm run typecheck               # strict TS ratchet (scripts/typecheck-baseline.json is empty)
pnpm run lint                    # oxlint ratchet (scripts/lint-baseline.json is empty)
pnpm run build:catalog           # after changing Studio or email controls: the Assistant's list of them
pnpm run test:year-ahead         # vitest with shifted clock (CLOCK_SHIFT_DAYS / CLOCK_AT)
pnpm run test:studio             # Studio Chromium e2e against /studio-fixture.html
pnpm run test:studio-controls    # Studio control audit
pnpm run test:storefront         # shopper smoke test against built dist/
```

Cloud Functions (`functions/`): `npm ci`, `npm run serve` (emulators), `npm run deploy`, `npm run logs`.

## Verification & CI gates

- **Check `.github/workflows/` before pushing** (e.g., `ci.yml`, `app-release-notes.yml`, `deploy-firebase.yml`).
- **CI (`ci.yml`)**: every PR runs `test` (Functions load, `pnpm test`, typecheck, lint, `vite build`, Hosting check). `changes` then turns on only the checks the changed files can affect (`.github/scripts/affected.mjs`, which follows page imports): `studio-browser` (`STUDIO_SHARD=k/2`), `studio-controls` (`AUDIT_SHARD=k/6`), `storefront-smoke`, `firestore-rules`, `dependency-audit`. A changed workflow runs everything.
- **Typecheck & lint ratchets:** both baselines are empty — any new TS error or oxlint issue fails CI. Functions named `use…` are treated as React hooks by oxlint.
- **Studio fixture:** `pnpm dev` → `/studio-fixture.html` (in-memory `fakeStudioApi.ts`, writes logged to `window.__studioFixture.calls`).
- **`/run-lyricalmyrical`:** `.claude/skills/run-lyricalmyrical/SKILL.md` (`shot <path>`, `flow`, `eval`, `--phone`, `--dark`; admin via `/admin?debug=true#<tab>`).

## Conventions & gotchas

- Path alias `@` → `src/` (`vite.config.ts`).
- `pnpm.overrides` pins `@grpc/grpc-js` ≥1.14.6 and `protobufjs` ≥7.6.6; `functions/adminSdk.js` rebuilds namespace API on firebase-admin 14.
- React 19: `inert` takes a boolean (`inert={true}`). Animate with `m.*` from `motion/react` under `LazyMotion` (never `motion.*`).
- Vite 8 (Rolldown): find chunks by `moduleIds`, not name. TypeScript 7 has no JS API (scripts import `@typescript/typescript6`). `lucide-react` v1 has no brand icons (`features/site/socialIcons.ts`).
- `figma:asset/...` resolves via Vite plugin; use `ImageWithFallback` (`components/figma/`). Compose `src/app/components/ui/` primitives over hand-rolling UI.
- Tests live beside source as `*.test.ts(x)`. Use `pnpm install --frozen-lockfile` (plain `npm install` causes false `StripeCardForm.tsx` typecheck errors).

## Your job after every change

After completing any code enhancement, end your turn with a short **"Next moves"** list: 5 genuinely high-value suggestions for improving the app, ranked best-first.

- Write for the **shop owner**, not a developer. Each suggestion is 3–5 lines with **What** (concrete plain-language action), **Why it matters to you** (real business scenario: sale, customer, screen, order), and **Effort** (quick / medium / larger + plain time sense) on separate lines.
- **Never let code leak into the main sentences** (no function/variable names, CSS/hex, pixel sizes, or file names — if needed for tracking, put them in a trailing parenthetical after both sentences are complete).
- Offer to do the top one right away and briefly say why it's ranked first.
- Tie suggestions to what just changed (edge cases, sale/save/payment risk, next logical step); skip generic advice or say `"nothing pressing"` if none applies. Respect stack/serverless/safety constraints.

## Pull Requests & App release notes

- **New PR:** when asked, push immediately (`git push -u origin <branch>`) and open a ready-for-review PR via `gh` / GitHub MCP. After a PR merges, start the next change on a brand-new branch.
- **Auto-merge PRs (owner's standing instruction):** wait for `ready to merge` and `release-note` to turn green (`ready to merge` covers every check in `ci.yml`; a skipped check counts as passed), then, with no conflicts, merge it yourself (merge commit pinned to head SHA). Never merge while either is red, pending or missing.
- **Stuck pull requests:** a check after every merge (`stuck-pulls.yml`) comments on a pull request that clashes with main, whose checks never started or that stayed red. If one lands on yours, fix it then; one waiting for the owner's yes is kept ready, not merged.
- **Merging main into your branch:** `docs/agent-notes/*.md` and `tasks/lessons.md` keep both sides by themselves (`.gitattributes`). Read the result once for doubled lines.
- **App release notes (required on every PR):** add one new file `src/app/admin/updates/YYYY-MM-DD-NN-<id>.ts` (`export default { … } satisfies AppUpdate`, `NN` = next number for that day). Never edit another PR's note file. Keep summaries honest about what was actually verified.

## Claude Code notes

- **Session hook:** Remote Claude Code web sessions run `.claude/hooks/session-start.sh` to install workspace and `functions/` dependencies.
- **Local skills:** `.claude/skills/` holds repo skills including `/run-lyricalmyrical` (storefront/admin verification driver), `/grill-me`, and `grilling`.

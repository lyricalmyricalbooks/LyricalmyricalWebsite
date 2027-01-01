# CLAUDE.md: website

The live online bookstore of **Lyricalmyrical Books** (https://lyricalmyricalbooks.com): shop pages, admin and Cloud Functions. The owner is Julian, who is not a developer.

This guide covers this repository only. If others are open in the same session, each one's own guide rules its files.

**Start of every task:** read `tasks/lessons.md` (rules from the owner's corrections), then the guide of each area you will change (below).

## When two things pull apart, protect the higher one

1. **Checkout and payments:** money is never wrong, charged twice, or marked paid when it isn't.
2. **Buying:** a faster, clearer path to purchase.
3. **Catalog and SEO:** accurate products, pages people can find.
4. **Accessibility and trust:** usable by everyone, honest, private.
5. **Maintainability.**

## How to work here

- **A new feature needs the owner's yes to a plan first.** Then finish every step without stopping. For anything else, act; ask only when a choice changes the owner's goal.
- **Bugs and failing checks: just fix them**, at the cause. Reproduce first.
- **Work of three steps or more** gets a task file: copy `tasks/todo.md` to `tasks/todo/YYYY-MM-DD-<topic>.md`, tick it off, end it with `## Review`, and commit it with the change.
- **After a correction from the owner,** add the rule that prevents it to `tasks/lessons.md`.
- Keep each change as small as the task allows.

## Never do these

- **Only `stripeWebhook` (`functions/index.js`) marks a Stripe order paid,** takes stock, counts a discount or records revenue. Orders start `unpaid`. No browser code and no recovery job does it instead. PayPal, manual and free orders keep their own server paths.
- **Never charge a total the browser worked out.** The server prices every order.
- **Stock is held on the server before payment** and checked again when it settles. If the hold can't be made, the checkout stops. A payment already taken without stock is shown to the owner, never hidden.
- **Gift-card balances move only with a confirmed payment.** Never write `giftCards/*` from the browser.
- **The inventory app link is never a payment path** (`functions/inventoryLinkJobs.js`, `functions/inventoryLinkStore.js`).
- **Admin is one Google account:** `lyricalmyricalbooks@gmail.com`, checked by `ADMIN_EMAILS` and `requireAdmin`. Never loosen it.
- **`settings/*` is public.** Keys live only in `adminSecrets/*` (`admin/privateKeys.ts`) and Functions secrets. Unpublished designs stay in `themes/workspace` and `savedThemes/*`; shoppers read `getPublicSettings()`.
- **When what is read or written changes shape, change `firestore.rules` and `firestore.indexes.json` with it.**
- **No AI test or practice run without the owner's yes to that run and its price,** and never an automatic one. `scripts/paidAi.test.ts` lists the only files that may reach a paid AI; adding one or raising a limit needs that yes too.
- **Never add a catch-all rewrite to `firebase.json`:** an unknown address stays a 404.

## Where the rest lives

Each area's rules sit next to its code. Claude Code loads them when you work there; other tools must open them.

- **`functions/CLAUDE.md`**: Cloud Functions, payments, stock, email, security rules.
- **`src/app/admin/CLAUDE.md`**: the admin.
- **`src/app/admin/studio/CLAUDE.md`**: Studio, the only theme editor.
- **`src/app/features/site/CLAUDE.md`**: shop pages, checkout, SEO, photos, bundle.
- **`src/shared/CLAUDE.md`**: rules shared by the shop and the server.
- **`.github/CLAUDE.md`**: deploys and CI.

How a feature works, and why, is in `docs/agent-notes/<area>/` (one dated file each, `YYYY-MM-DD-<topic>.md`) and the older `docs/agent-notes/<area>.md`. A new must-follow rule goes in the area's guide, a feature's detail in a new note, and nothing else here (`scripts/claudeGuides.test.ts` checks the size).

Rules that reach across areas:
- Everything a shopper sees is editable in Studio, with its words in Text & labels and no hard-coded colours.
- After a Studio change, end the reply with a plain-English click path using the real on-screen labels.
- Rules, indexes and Functions go live before the pages that need them.
- `.agent/skills/studio-editor-verification/SKILL.md` covers rich-text, popover and sidebar work in Studio.

## Commands

```bash
pnpm install --frozen-lockfile   # never plain npm install: it causes false StripeCardForm.tsx type errors
(cd functions && npm ci)         # a separate package; pnpm test runs its tests too
pnpm dev                         # localhost:5173; /studio-fixture.html is Studio on made-up data
pnpm test                        # vitest; one file: pnpm vitest run path/to/file.test.ts
pnpm run typecheck               # both baselines are empty: any new error fails
pnpm run lint
pnpm run build                   # also writes the sitemap and ready-made pages to dist/
pnpm run build:shared            # after changing src/shared/
pnpm run build:catalog           # after changing Studio or email controls: the Assistant's list of them
pnpm run test:studio             # Studio in a real browser; test:studio-controls checks every control
pnpm run test:storefront         # a shopper's path through the built dist/
pnpm run test:checkout           # buys books in a private copy of the shop, pretend Stripe (needs Java)
pnpm run test:pages              # every shop page before and after your change (reads live public data)
pnpm run test:year-ahead         # the tests with the clock moved forward
```

## Verification

- Before pushing: `pnpm test`, `pnpm run typecheck`, `pnpm run lint`.
- **Anything a shopper or the owner can see:** use `/run-lyricalmyrical`. Take phone and desktop shots (night too where it applies), or run its `flow` for the purchase path, and look at them before merging.
- **Focus, text selection, rich text, pop-overs, drag and sidebars** need a real browser; a jsdom test proves nothing there.
- **Studio and Pages edits need the round trip:** edit, save, see it on the shop, use it as a shopper.
- **A redesign is finished only when the screen compare is clean** (`screens/README.md`). Photograph the screens before you start.
- CI runs only the checks the changed files can affect (`.github/scripts/affected.mjs`); a changed workflow runs them all.

## Traps

- Links and assets use the router and `import.meta.env.BASE_URL`, never a fixed root path. Every address the shop is built for is in `ALLOWED_ORIGINS` (`functions/index.js`).
- Animate with `m.*` from `motion/react`, never `motion.*`: one use puts the whole engine in the shop's first load.
- React 19's `inert` takes a boolean: `inert={true}`.
- Vite 8 names shared chunks after any module in them: find a chunk by `moduleIds`. TypeScript 7 has no JS API: scripts import `@typescript/typescript6`.
- `lucide-react` has no brand icons: use `features/site/socialIcons.ts`.
- Keep the `overrides` for `@grpc/grpc-js` and `protobufjs` in both `pnpm-workspace.yaml` and `package.json` (security fixes). Functions get `admin` from `functions/adminSdk.js`, never straight from firebase-admin.
- The linter treats any function named `use…` as a React hook.
- `figma:asset/…` imports resolve to `src/assets/`. Build from `src/app/components/ui/` before hand-rolling (the admin has its own kit, see its guide).
- SEO tags come from `src/app/lib/seo.ts`. Keep the referral-source capture in `src/app/App.tsx`.

## Pull requests

- **Every finished change gets a pull request, without being asked** (every AI tool; unless the owner wants it kept local). Open it ready for review. If your tool can't, say so in the reply.
- **Before starting on a screen, see what the open pull requests change** (`gh api repos/{owner}/{repo}/pulls`, then each one's `/files`). If one touches the same file, build on its branch or wait.
- **Release note, on every pull request:** one new file, `src/app/admin/updates/YYYY-MM-DD-NN-<id>.ts` (`export default { … } satisfies AppUpdate`, `NN` = the next number that day). Say only what was really checked. Never edit another's note.
- **Merge main into your branch once,** right before the last push. Notes and lessons keep both sides by themselves; read them once for doubled lines.
- **Merge it yourself** once `ready to merge` and `release-note` are green and nothing clashes: a merge commit, pinned to the head SHA. A skipped check counts as passed. Never merge while either is red, pending or missing. Merging puts it live; `/release-manager` has the steps, the proof and the way back.
- **If `stuck-pulls.yml` comments on yours, fix it then.** One waiting for the owner's yes is kept ready, not merged.
- After a merge, start the next change on a new branch.
- Lists (pages, page ids, icons) stay one entry to a line, and a new page goes beside its own kind, so two changes never clash.

## End of the reply: "Next moves"

After a code change, end with five suggestions for the app, best first, tied to what just changed (a sale or save at risk, an edge case, the next logical step). Each has three lines:

- **What:** one concrete action, said as you would out loud.
- **Why it matters to you:** a real sale, customer, screen or order.
- **Effort:** quick, medium or larger, and what that means in time.

Write them for the shop owner, with no code names, colours or sizes in the sentences. Offer to do the top one and say why it is first. If nothing is worth doing, say "nothing pressing".

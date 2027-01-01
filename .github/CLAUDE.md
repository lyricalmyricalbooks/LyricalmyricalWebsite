# Deployment and CI workflows

How each part works and why: `docs/agent-notes/site/2027-01-01-hosting-and-deploys.md` (read the part you are changing). Hosting itself: `docs/FIREBASE_HOSTING.md`, `docs/CUSTOM_DOMAIN.md`. A workflow change is proven only by its first real run: follow that run.

## What publishes what

- **Shop pages:** `deploy-pages.yml` ("Deploy storefront"; the file name is kept for `keep-refresh-alive.yml`) puts them on Firebase Hosting, https://lyricalmyricalbooks.com, on a push to `main` and every 15 minutes when published content changed. GitHub Pages only forwards old links.
- **Rules, indexes, Storage rules and Functions:** `deploy-firebase.yml`. It never deploys Hosting.
- `weekly-check.yml` tests the live shop every Monday and opens an issue titled "Weekly check failed".
- `keep-refresh-alive.yml` stops GitHub switching scheduled workflows off after 60 quiet days: every scheduled workflow goes on its list.

## Order and safety

- The backend goes live before the pages that need it: the `firebase-first` job waits for `deploy-firebase.yml` on the same commit. Its path list stays identical to that workflow's `on.push.paths`.
- If the Firebase deploy fails, the pages are held back on purpose. Fix the backend and re-run; don't start "Deploy storefront" by hand to get past it.
- Deploys are never cancelled: no `cancel-in-progress: true` in them (`scripts/hostingConfig.test.ts`). A run overtaken by a newer merge ends green as "superseded".
- No `--force` on the Firebase deploy: it would delete indexes and functions missing from the repo. Delete those deliberately.
- `deploy-hosting` holds the deploy key, so it restores no cache. `build-hosting` has no secrets.
- Repository variable `FIREBASE_HOSTING_ENABLED` stays `true`; it is the emergency stop.

## Addresses

- `SITE_URL` (repository variable) is the one site address. It is `https://host` with no folder, never github.io, and is listed in `ALLOWED_ORIGINS` (`scripts/siteAddress.test.ts`, `scripts/siteAddressCheck.mjs`). Every default in the code agrees with it.
- The forwarding pages carry an old visitor's bag and order key across (`features/site/movedState.ts`). It refuses gift-card lines and fills only an empty bag: keep both.

## `firebase.json` hosting

- No catch-all rewrite: an unknown address is a real 404. A new top-level route goes in the rewrite regex, unless it is prerendered.
- Old Big Cartel addresses are exact 301s, one hop each. Never add `/product/**` or `/category/**`.
- Settings › General › URL redirects are merged in at deploy (`scripts/hostingRedirects.mjs`): keep that step in both Hosting jobs.
- The Content-Security-Policy never lists scripts, frames or connections (it breaks Studio, custom code and Stripe), `Permissions-Policy` never names `payment`, and there is no COOP header (sign-in pop-ups).
- Header rules use `regex` sources, and one path never gets two values for a header.
- `/cart` is noindex, and robots.txt must not disallow it.
- Keep `scripts/carry-previous-assets.mjs`: without it, pages saved from the last release lose their styles.

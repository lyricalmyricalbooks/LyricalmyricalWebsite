---
name: run-lyricalmyrical
description: Run, start, build, screenshot and drive the Lyricalmyrical shop (storefront, checkout, admin dashboard, Studio theme editor) in a headless browser. Use whenever you change anything a shopper or the owner sees (to check it before merging and for PR screenshots), to reproduce a reported bug, or when asked to run the app, take a screenshot of a page (desktop, phone or night mode), walk the add-to-bag/checkout flow, open an admin page or Studio, or run the test suites.
---

The shop is one Vite + React SPA (storefront and admin) reading the **live** Firebase project. Agents drive it with
`.claude/skills/run-lyricalmyrical/driver.mjs` (Playwright, headless Chromium): one command per screenshot, flow or JS
probe. Paths below are relative to the repo root.

## Setup

Node 22 and pnpm are already in the cloud container. No apt packages were needed.

```bash
pnpm install --frozen-lockfile
(cd functions && npm ci)          # vitest also runs functions/*.test.js
```

## Run (agent path)

Start the dev server once in the background. The driver reuses it at `http://localhost:5173`. If nothing is
listening there, it starts its own Vite server for that one run (adds a few seconds).

```bash
nohup pnpm dev --port 5173 --strictPort > /tmp/vite.log 2>&1 &
```

```bash
D=.claude/skills/run-lyricalmyrical/driver.mjs
node $D shot /                                    # home page, 1440×900 → /tmp/shots/home.png
node $D shot /books/the-hound --phone             # phone (390×844, touch, 2×)
node $D shot / --dark --out /tmp/shots/home-dark.png
node $D flow                                      # home → book → add to bag → checkout, 4 shots
node $D shot /studio-fixture.html                 # Studio with in-memory data (no sign-in, no writes)
node $D shot '/admin?debug=true#orders'           # admin shell, signed in as a fake owner
node $D shot '/admin?debug=true#settings/general' --dark
node $D eval / 'document.title'                   # print any JS expression's value
```

| flag | effect |
|---|---|
| `--phone` | 390×844 touch viewport at 2× |
| `--dark` | dark colour scheme for the shop; also sets the admin's own night mode |
| `--full` | full-page screenshot |
| `--out <file>` | screenshot path (`shot` only) |
| `--wait <css>` | wait for this selector instead of the default for that route |

Screenshots go to `/tmp/shots/` (`SHOTS_DIR` changes it). On failure: `/tmp/shots/failure.png`. Exit code 1 means a
step failed or the page threw (a caught "failed to render" counts as well). **Look at the screenshot with Read**
before you call a UI change done.

Admin pages are hash routes: `#overview`, `#orders`, `#customers`, `#inventory`, `#catalog`, `#discounts`,
`#reviews`, `#messages`, `#design`, `#settings/<general|shipping|payments|taxes|notifications>` (ids in
`src/app/admin/riso/nav.ts`). Studio deep links use the same hash format as the real admin (`#designer?…`, see
`src/app/lib/studioLocation.ts`).

For anything the driver doesn't cover, copy its `open()`/`snap()` pattern into a scratch script, or extend
`scripts/studio-e2e.mjs` (Studio) and `scripts/storefront-smoke.mjs` (shop) when the check should live in CI.

## Run (human path)

`pnpm dev`, then open http://localhost:5173. `/admin` needs Google sign-in as the shop owner.

## Test

```bash
pnpm test                         # vitest: 629 files / 4,347 tests, about 90 s
pnpm run typecheck                # baseline is empty: any type error fails
pnpm run lint
SMOKE_URL=http://localhost:5173 CHROMIUM_PATH=/opt/pw-browsers/chromium node scripts/storefront-smoke.mjs   # about 35 s
STUDIO_URL=http://localhost:5173 CHROMIUM_PATH=/opt/pw-browsers/chromium STUDIO_ONLY="zoom" node scripts/studio-e2e.mjs
```

`STUDIO_ONLY="<words>"` runs only the Studio checks whose name contains those words. The full Studio suites take about
15 min each on one machine. CI runs them in shards, so push and read the checks instead of running them all here.

## Gotchas

- **The repo's Playwright (1.64) wants a browser build that isn't downloaded** (`chromium_headless_shell-1248`). The
  container's `/opt/pw-browsers/chromium` (build 1243) works with it. The driver picks it up by itself. The repo
  scripts need `CHROMIUM_PATH=/opt/pw-browsers/chromium`. Never run `playwright install`.
- **Data is live, but read-only here.** The shop reads the published catalog and settings from Firestore. The driver
  answers the cookie banner "Reject", automated browsers are never counted as visitors, and checkout stops before Pay.
- **`?debug=true` admin is a shell, not a signed-in session.** It works on the dev server only (`import.meta.env.DEV`).
  Public data shows (Settings › General, shipping zones). Anything private shows its error state, because Firestore
  refuses unsigned reads: "Orders didn't load", "Failed to load books", and the yellow "Couldn't finish checking for
  problems" banner on every page. Use it for layout, nav and styling. Studio with data is `/studio-fixture.html`
  (`?live=1` loads a snapshot of the published design). Saves in debug mode are refused by the rules, so nothing reaches
  the live shop.
- **Admin night mode is its own setting** (`localStorage.adminThemeReso`), not `prefers-color-scheme`. `--dark` sets
  both.
- **Stripe.js, Google Fonts and some third-party scripts are blocked by the container's proxy**
  (`ERR_TUNNEL_CONNECTION_FAILED`). Checkout still renders without the card field ("Card form failed to load"), and
  carrier quotes fall back to the shop's own rates. These are console errors, not crashes. Don't chase them.
- **Add-to-bag needs `click({ force: true })`.** The button animates forever, so Playwright never sees it as "stable".
  Some books are sold out or sold only in editions. The flow tries up to 8 books and picks the first edition.
- **A cold dev server reloads the page once** while Vite pre-bundles dependencies. The driver waits for real content
  (`header`, `.fm-pdp-title`, `[data-studio-editor]`, `main`), never a fixed sleep.
- **Words and colours are editable in Studio**, so match elements by class, id or `data-studio-label`, not by visible
  text (except the "ADD TO BAG" or "checkout" regexes the smoke test also uses).

## Troubleshooting

- **`browserType.launch: Executable doesn't exist at /opt/pw-browsers/chromium_headless_shell-1248/...`**: you ran a
  repo script without `CHROMIUM_PATH=/opt/pw-browsers/chromium`.
- **`Error: Port 5173 is already in use`** from `pnpm dev --strictPort`: a server is already running. The driver will reuse it.
- **Admin screenshot shows the "Sign in with Google" card**: you left out `?debug=true`, or you are pointing
  `BASE_URL` at a production build (`vite preview` or the live site), where debug mode is compiled out.

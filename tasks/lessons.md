# Lessons

Rules learned from the owner's corrections. **Read this at the start of every task.** After any new correction, add a
rule under the right heading: what to do (or never do), then **Why:** with the date and what happened. Keep each rule
short; edit an old rule instead of adding a near-duplicate.

## Design (everything shopper- or admin-facing)

- **Ship only "super high design".** Strict type scale, spacing rhythm, grid alignment, restraint, polish and
  consistency. Verify with browser screenshots before merging; never ship something that merely works but looks
  average. **Why:** standing rule, 22 Oct 2026.
- **When the owner picks a design concept, build all of it in the first PR.** Before merging, compare the result
  against the concept item by item and list anything left out. **Why:** the first Overview concept A build did only
  part of it (21 Oct 2026: "not sure why it wasn't completely fixed before").
- **Shopper-facing parts are editable in Studio.** Each new part gets a Style control and its words in Text & labels,
  with no hard-coded colours. **Why:** checkout redesign, 22 Oct 2026 ("everything editable in the designer").

## Admin UI

- **Before building a picked concept, say back its layout in one plain line** ("settings open in a panel on the
  right; the page list stays on the left") and build that. If Julian's earlier words describe something else ("one
  panel"), ask once before building. **Why:** 1 Dec 2026, he tapped concept A (inspector on the right) but wanted
  B (one panel on the left); two steps shipped on the wrong layout before he noticed.

- **The admin look is Colophon bento** (white tiles on warm paper, black pills, tiles that double as filters, no red). It
  replaced Riso Press, Pressroom and Calm. Compose the shared `.rp-*` pieces (the class names stayed); never hand-roll a
  page-only restyle. **Why:** 22 Oct 2026, two coexisting looks were the main inconsistency; 22 Dec 2026, "needs a full
  top to bottom makeover" and Julian picked "Yes, build both".
- **Never use the old ugly admin style:** red-square eyebrow labels, explanatory paragraphs under headings,
  multi-sentence descriptions, heavy shadowed boxes, chunky outlined/shadow or uppercase buttons, numbered step
  headings stacked on one page. **Why:** the owner was angry twice on 22 Oct 2026 (shipping profiles PR #731/#733,
  Settings › General PR #735): "keep running into the ugly design features, stop doing this".
- **Admin copy is short, sharp and stylish:** one punchy line at most (card descriptions ≤ 70 characters).
  **Why:** 22 Oct 2026, "this is not sexy wording, do better".
- **A makeover covers every page, sub page, pop-up, menu and empty/loading/error state**, not a sample. List them all
  first. **Why:** 22 Dec 2026, "all pages, all sub pages, all pop ups"; "when i say top to bottom i mean it".
- **Every admin page uses the Masthead header:** one big title, underlined sub tabs right under it, numbers in one
  strip, small filter chips, and **no description line under the title**. A page never repeats its own title.
  **Why:** chosen 20 Oct 2026 from six concepts.
- **Prefer sub tabs over long single pages** when adding to an admin page. **Why:** 20 Oct 2026, reads cleaner.
- **The admin rail's sub line reads "Website admin"**, never "Back office". **Why:** PR #782, 22 Oct 2026.

## Shipping work

- **Check every visible change in the running app with `/run-lyricalmyrical`** before merging: shots of the pages you
  touched on phone and desktop (night where it applies), read with your own eyes, and attached to the PR. Reproduce
  bug reports with it first. Tests alone don't count as seeing it work. **Why:** 1 Dec 2026, Julian: "the project
  should be using this skill often".

- **Ship a PR early, keep follow-ups small.** With parallel helpers, open the PR with what is done instead of waiting
  for every helper; still run tests and a fresh-context review before merging. **Why:** 20 Oct 2026, the owner
  complained the agents "aren't working" and wanted the PR.
- **Merge your own PR once every check is green and there are no conflicts**, without asking. Merging deploys live.
  If the owner merged first, start the next change on a new branch and PR. **Why:** standing rule since 12 Oct 2026.
- **Add SEO wording; don't replace existing wording.** **Why:** owner preference, 20 Oct 2026.
- **Don't suggest "moving to the domain".** The shop has lived at lyricalmyricalbooks.com since 18 Oct 2026.

## Repo gotchas that cost time before

- **Don't use a browser date box (`type="date"`) for a date people may know only in part.** A half-typed date
  reads as empty and saves nothing, with no message. Use a text field with `publishDateInput`-style checking.
  **Why:** 25 Nov 2026, the book Publication date "does not save".

- **Use `pnpm install --frozen-lockfile`**, not plain `npm install`: drifting packages cause a false typecheck error
  in `StripeCardForm.tsx`. **Why:** 18 Oct 2026.
- **The guest order create rule in `firestore.rules` (`guestOrderOk`) has a 1000-expression budget.** A new
  browser-written order field must be one string with a size check, written on `d`, and added to the "fullest order" in
  `scripts/firestore-rules-emulator.mjs`: test every optional field **together**, not one at a time. **Why:** 18 Oct
  2026, orders went PERMISSION_DENIED; again until 22 Dec 2026 for orders with a note, which no test combined.
- **When a shopper says a card "wouldn't go through", check whether the order was ever saved** (orders, Stripe, and the
  day's `analytics` `checkout` counters: `failed` is not `declined`) before answering about the card brand. **Why:**
  22 Dec 2026, "Discover is accepted" was true and beside the point.
- **A shopper's write goes through Firestore Lite (`src/lib/lite.ts`), never the full SDK's `setDoc`.** The full SDK
  queues an undeliverable write and its promise never settles, so the button spins forever. **Why:** 22 Dec 2026, Pay.
- **Never start "Deploy storefront" by hand while "Deploy Firebase" is failing** when the frontend needs new rules.
- **Each PR adds its own release-note file**; never edit another PR's note file. **Why:** parallel PRs conflicted.
- **A restyle rebuilds hand-made parts; it never flattens them.** Before changing a page with its own character (the poster
  sign-in, a statement, a drawn section), list what makes it special and keep it, or ask. Look at every state with real-size
  data and measure gaps and text sizes. **Why:** 22 Dec 2026, "the front page used to look much cooler" and "hand designed
  treatments i did" after sections were only recoloured.
- **Judge a page filled with realistic records, never near-empty**, and check that parts marked hidden stay hidden. **Why:**
  23 Dec 2026, bars covered the real Stripe fees report in the inventory app and empty sample data had not shown it.
- **A style rule with `:has()` never ends in "anything" (`*`, `:last-child`, `:nth-child`).** Name the part it is for.
  **Why:** 23 Dec 2026, four such rules restyled the whole admin on every added element (`riso/slowSelectors.test.ts` guards it).
- **Check a restyle at every window width, not one desktop size.** Run `--squeeze` at 1024 to 2400, and let a part follow its own
  card's width, not the window's. **Why:** 23 Dec 2026, Julian's wide window showed previews covering the fields on General
  after eight rounds checked only at 1440 and on a phone.
- **Before calling a restyle complete, open every fold, every edit mode and the Ctrl K search.** Fill them with made-up Google
  figures too. **Why:** 23 Dec 2026, nine rounds never opened "Your widgets", so 75 widgets kept their old look until Julian pointed at them.
- **List every screen from the code before a restyle, Studio included, and open pop-ups with records in them.** **Why:** 23 Dec
  2026, ten rounds passed over the whole Studio, and orders were never looked at with a return open.
- **"One style" means replacing the old layers, never adding a newer one on top.** Change the rule that draws a thing in
  `src/app/admin/look/`. **Why:** 31 Dec 2026, Julian: "replacing the stacked layers of styling into one colophon Bento style".
- **Improve the real screens before offering a new look.** Show before and after of the page Julian already uses. **Why:** 31
  Dec 2026, five new layouts were turned down: "we just need to improve what is already in the website and inventory app".

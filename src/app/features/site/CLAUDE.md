# Storefront (shop pages, checkout, SEO, photos)

Shopper-facing pages, checkout (`src/app/Checkout.tsx` too), SEO and prerendering, photos and the storefront bundle. Every storefront part must be editable in Studio: read `src/app/admin/studio/CLAUDE.md` before adding one.

## Standing rules

### Extras a Studio switch turns on
- A new line, button or box goes in its own folder, `features/site/extras/<name>/`: the component, its tests and a `feature.ts` with its Style controls, words and click-to-edit regions. The registry picks it up, so edit none of the big lists by hand.
- `feature.ts` holds data only (shopper code reads it). Folders apply in name order unless one is anchored after another (`orderFeatures` in `extras/featureKit.ts`); a missing anchor throws.
- Move an older extra into a folder when you next change it.

### Authority and checkout
- Storefront prices, totals, discounts, pickup, ship-by and tax lines are display only; the server prices and charges. Only the order record's `paid` confirms an order.
- Checkout flow steps and landing outcomes are events in `features/site/checkoutFlow.ts`, never new `useState` flags. Step components (`Checkout*Step.tsx`, `CheckoutOrderSummary.tsx`) are display only; state, checks and payment calls stay in `Checkout.tsx`. `checkoutWiring.test.ts` reads those files.
- Add any new shopper-editable order field to `cardAttemptKey`. `createCheckoutSubmission().reset()` runs only from `onPageRestored`. Missing/invalid Stripe keys block payment; never route to hosted Checkout.
- No third-party IP lookup in the browser. Client and server exchange-rate freshness windows and sane bounds stay equal.

### Built-in page parts
- A shop page's fixed blocks (book grid, buy box, newsletter, checkout form…) are listed in `features/site/pageParts.ts` and drawn through `components/PageStack.tsx`, so the owner can move them. A new block goes there, not straight into the page. A design stores no part until one is moved.

### Bundle and data
- The shopper entry stays free of Auth, the full Firestore SDK and `admin/api.ts`: get Lite through `lib/lite.ts` (`await lite()`), never a static Firebase import (`lib/shopperBundle.test.ts`). Never mix Lite and full-SDK refs.
- Animate with `m.*` under `LazyMotion`, never `motion.*`; no CSS `transition-all/transform` on a motion-animated element. New third-party tags load through `lib/afterPageLoad.ts`.
- Shopper book queries filter `status == "published"`; show books through `isLiveBook`. The catalog file (`dist/storefront-data.json`) never carries a field the Firestore path lacks, and both paths share transforms. Catalog triggers never use `retry: true` (`catalogVersion.test.js`).
- Preview and prerender never write. Clocks and countdowns start after mount, never in the prerender.

### Photos and Storage
- Never render `photos[n].url` for a shopper: use `photoSrcSet`/`smallPhotoUrl`. New grids pass `gridPhotoSizes` with their real columns. Frame-filling `<img>`s spread `framingStyle` and render `<PhotoToneDefs>` beside them (`photoFraming.test.ts`).
- Keep `storageImageSweep`'s ladder equal to `BOOK_PHOTO_WIDTHS`. Never upload to a path that is later overwritten. Book `<video>`s start muted with `controls`.

### SEO and links
- Anything that opens another shop page is a real `<a href>`, never a click-only `div`/`button` (`sectionBookLinks.render.test.tsx`).
- Private pages (account, checkout, tracking, previews) are noindex and stay out of the sitemap and prerender. A failed catalog read is never `fresh`, so it never shows "not found" or noindex.
- No fabricated reviews or ratings in JSON-LD. Keep `merchantFeed.mjs` creator names equal to `bookCreators`.
- Live money that changes on screen carries `translate="no"`; never a page-wide `notranslate`.

## Feature notes

Before changing a feature, read its notes. `grep -n '^## ' docs/agent-notes/site.md` lists the older ones (it is long: read only your section); the newer ones are one file each in `docs/agent-notes/site/`. A new note is a new file there.

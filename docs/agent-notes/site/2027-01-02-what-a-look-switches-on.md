# What a look switches on by itself, and the six shop improvements (2 January 2027)

Julian: "Do the 6 improvements" (picked from six drawn ideas for his Riso Noir look).

**Look defaults.** `features/site/themeDefaults.ts` lists the settings a look answers when the design never chose them.
`withThemeDefaults` is applied once where the shop reads its design (`useSiteData.ts`), and in Studio for what a control shows
(`shownDefaults` in `StudioEditor.tsx`, `headerPanel.ts`, `bookPanel.ts`). Any saved choice wins, off and empty included, and
nothing is written to the design. Other looks keep every one of these off.

**The six**, each a Studio switch in its own `extras/` folder:

- `related-in-stock`: "More books you can buy now" leaves out sold-out, coming-soon and priceless books; artist under each title.
- `pdp-edition-boxes`: editions as buttons, cheapest first, the cheapest in stock already picked. `firstEdition` is also what the
  bag's one-tap add picks, so the price there matches the book page.
- `pdp-solid-add`: Add to bag filled; the price joins it above 767px only (the phone button shares its row with two icons).
- `cart-loud-checkout`: Checkout filled, with the same total the bag shows. Display only: the server prices the order.
- `phone-menu-links`: a full-screen menu with a line under each link, Artists, Track order, and one link in the announcement colour.
- `rescue-books`: in-stock books on a wrong address (a missing book too) and an empty wishlist. Reads the books the page already has, no new request.
  The row is its own file, fetched only when it shows: a book page is at 419 of its 420 KB budget, so new parts go in late too.

**Photo row on phones** (`pdpThumbsPhone: "row"`) uses the setting from PR #1072. `phoneThumbsCss` must stay after the fill rules:
both have the same weight, so the later one wins. A thumbnail is always cut at the edge, so the row looks like it moves.

**Phone header row** (`phoneHeader.ts` › `WORD_ROW`, only with the word Menu): name, search, bag and Menu share the row with even
gaps and both ends on the page's margin; below 360px search leaves, because the menu has it.

Room on the book page (limit 420 KB, `scripts/shopPageScripts.test.ts`): the shop reads the extras only for their click-to-edit regions, through `extras/regionFeatures.ts`, which a build replaces with the finished list. Import `extras/registry.ts` from the admin only. CI measures about 1 KB more than Node 22 does.

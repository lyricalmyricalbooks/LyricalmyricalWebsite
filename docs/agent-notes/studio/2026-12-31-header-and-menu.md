# Header and menu (31 December 2026)

Step 1 of the owner's plan to bring the website's designer to the Colophon designer's level
(https://claude.ai/artifact/MS4ZJePxKddAud6d6BqY3N, approved "All seven, in order"). **Add only**: an untouched website draws
exactly as before, and the red footer, the catalog and the present header stay choices.

## Where it is
Studio (new screen) › Parts › **Header and menu**, or a click on the header in the page. The old screen keeps its settings lists.

- `studio/StudioHeaderPart.tsx`: the panel. Views: main, a piece (logo, links, search, bag…), `link:<key>`, add, addLink.
- `studio/headerPanel.ts`: pure; what every choice writes. The first picture, "Your header now" (tile id `""`), means no
  `headerLayout`. Leaving it notes what the layout and the menu were in root key `headerBefore`; coming back puts them back
  exactly, except a menu the owner has changed since. `headerPlaces` ("Your own") is kept for next time.
- `studio/pieceTabs.ts`: which Theme settings sit under each piece. `pieceTabs.test.ts` fails when a setting of the header,
  logo or menu links groups has no home there.
- `studio/partColours.ts` + `StudioColourChoice.tsx`: Colours as pictures. "Yours" = `elementOwnColours.<part>` with
  `elementSchemes.<part>` = `scheme-yours`; "Soft" = `scheme-soft` (worked out from the page's colours, never saved).
- `studio/lastPick.ts`: what is picked last always shows (it clears whatever would hide it).
- `StudioPhoneBeside.tsx`: the page on a phone beside the computer one while the header is open (1280px and wider).
- `studio-screen.css`: the panel's look, tokens only. Its small layout drawings are `.studio-header-art[data-art=…]`.

## On the shop
- `features/site/headerLayout.ts` lists the layouts. The six that are not one row (giant, boxes, islands, dock, tabs, notice) are
  drawn by `HeaderShapes.tsx`/`headerShapes.ts`; "Your own" by `headerPlaces.ts`; the rest by `StoreHeader.tsx`.
- `navOneList` = one menu list in the owner's order, read only through `headerNav` (`navItems.ts`). It is switched on by the
  first change to a link, keeping the menu as it was. `navLinkOverrides` holds renamed, hidden, phone-only and photo links;
  a page's own title never changes.
- "Float the header": a second row (links under the name) floats as its own rounded bar.
- Headers let go of the top of the page on screens up to 500px high, except the side menu.
- A drop-down near the right edge of the page moves in so all of it stays on screen (`NavDropdown`).
- Every layout has a phone menu for each "On phones" choice, "Big name" and "Your own" too (`headerShapes.test.tsx`).
- Nothing writes the menu order until the pages have arrived (`pagesReady`), and every older order writer goes through
  `intoWholeOrder` (`functions/assistantSetup.js` has its own copy), so own links and Shop keep their places.
- A long menu that doesn't fit folds into the menu button (`useNavBelow`), so every layout suits this shop's six long links.

## Checks
`headerPanel`, `lastPick`, `pieceTabs`, `headerShapes`, `headerPlaces`, `headerPieces`, `navOneList` tests, four "new screen" checks in
`scripts/studio-e2e.mjs`, and `pnpm run test:pages`. Look at a header with its menu open, scrolled, and on a book page too.

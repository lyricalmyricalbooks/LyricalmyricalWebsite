# The admin and Studio lead to each other (31 December 2026)

From Colophon's Shipping page. One list, `websiteLinks.ts` › `WEBSITE_LINKS`, read in both directions; add a line there when a setting
shows something that is kept in the admin. `websiteLinks.test.ts` fails on a page, card or setting that does not exist.

- **Admin to Studio** (`OnYourWebsite.tsx`): "On your website" at the foot of a page lists where it shows, each line opening that exact
  setting. A page with sub tabs lists only what the open one holds. A published book and an order have the same card in their side column.
  The Design page has a Menus card, and each of the shop's own pages opens itself.
- **Studio to admin** (`studio/AdminLink.tsx`): the foot of a page of settings says where the thing itself is kept, with one button. Only when
  most of the settings on that page belong there (`keptIn`). While a book's page is shown the button opens that book.
- **Coming back.** The admin page then has "Back to designer · Home" (on a book, in place of the back arrow) and lands on the same setting.
  Exit in Studio returns to the admin page it was opened from. Leaving Studio saves the draft first and never publishes.
- **Menus** (`studio/menuPlaces.ts`): a page lists the links to it, and a link leads to its page, category or book.
- **Find in Studio** lists what is kept outside it apart, under "In the rest of your shop" (`OUTSIDE_STUDIO`, at most three).
- Addresses: `lib/studioLocation.ts` gained `o=` (a setting), `m=` (a menu or its link to one address) and `p=paid` (after paying).
- Prices, stock, orders and payments are only linked to. Nothing here writes them.

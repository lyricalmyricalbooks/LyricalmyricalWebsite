# How the admin looks

One set of sheets draws the whole admin (Colophon bento). It replaced 23 sheets that were stacked on top of each other
(31 December 2026). **Change the rule that draws a thing; never add a later sheet or a stronger selector to win over it.**

| Sheet | What it holds | Loaded |
| --- | --- | --- |
| `one-style.css` | Colours, corners, sizes and type shared with the inventory app. The same file, byte for byte, in both repositories (`src/styles/one-style.css` there): change both together | everywhere |
| `one-parts.css` | The finished parts both apps draw: page top, list, form, pop-up, menu, empty, failed and loading page (`pt-…`). The same file, byte for byte, in both repositories; their React side is `riso/parts.tsx` | everywhere |
| `base.css` | The page itself, night mode's extra colours, focus, print | everywhere |
| `parts.css` | Shared parts: buttons, fields, badges, cards, tiles, pills, tables, dialogs, the "needs you" line | everywhere |
| `shell.css` | Menu, top bar, search, phone menu | everywhere |
| `pages.css` | Customers, Bookshops, Inventory, Discounts, Gift cards, Reviews, Messages, Design, Settings | everywhere |
| `orders.css` `books.css` `overview.css` `launches.css` `linkpage.css` `seo.css` `assistant.css` | One page each | with that page |

`riso/components.tsx` loads the first six; each page's own code imports its sheet. A rule that a second page needs moves
to `parts.css` or `pages.css`, because a page's sheet is missing until that page has been opened. Studio has its own three
sheets in `studio/`, drawn over these.

## The five rules of the look

1. **Get to the work.** The title, one short line, one black button. Warnings share one white line ("4 things need you").
   Counts that filter a list are pills.
2. **Every item says its next step.** An order carries one black button; an order that has to wait says why in grey.
3. **Colour means something.** Tiles are white. Apricot is only for what is late, low or waiting on you, red only for what
   failed. Mint, sky and lilac appear in icon squares, avatars and charts.
4. **Say less, in plain words.** Sentence case, no codes or technical words, card descriptions of 70 characters at most.
5. **Same as the inventory app.** Same bar, titles, tiles, pills and buttons, so moving between the two feels like one app.

`oneStyle.test.ts` fails on an extra sheet, a typed corner, a name that doesn't exist, and a shared part defined only in one
page's sheet. The black sign-in poster and printed papers keep their own look.

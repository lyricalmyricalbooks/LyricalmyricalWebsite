# Artist page, All artists and Bookshops page: one panel (31 December 2026)

The new screen's panel for a page whose one built-in part is made of pieces. **To give another page the same panel, add an entry
to `SMALL_PAGES` in `smallPages.ts`**; `StudioPagePart.tsx` draws every entry and `StudioEditor` needs nothing new.

- An entry has: a layout setting with its pictures (`.studio-page-art[data-art=<surface>-<layout>]` in `studio-screen.css`), pieces
  (each with its page regions, words, and a screen of the page if it has several), and books in a row.
- **Every word of the page's Text & labels group must be behind exactly one piece** (`smallPages.test.ts`).
- An eye writes `regions.<id>Visible` on the page's own surface: the two artist pages share region ids. Layouts are written for the whole shop.
- "Room, size and colour" opens the region's ordinary element settings (`pageView: "own"`, `backTo` = the piece).
- Layouts live in `features/site/artistLayouts.ts` and `trade/tradeStyle.ts` (Bookshops: data attributes and CSS only, no markup).
  Nothing chosen adds no attribute and no class, so the page is drawn as before.
- "Big cover beside" falls back to the usual page for an artist without a photo.
- The Bookshops page shows one screen at a time: opening a piece sends `SHOW_STEP` to the preview (`previewBridge.ts`), heard by `TradePreview`.
- The old designer has the same five layout settings under Custom pages & features.

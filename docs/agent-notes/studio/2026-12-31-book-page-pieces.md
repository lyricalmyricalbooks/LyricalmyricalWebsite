# Photos and buying on a book's page (31 December 2026)

Studio › a book › Parts › Photos and buying: four layouts as pictures, the photos, and the pieces beside them in the owner's order.
The rows under the book (recommended books, reviews, recently viewed) open in the same panel. From the Colophon designer. Nothing set =
the page exactly as before. Prices, stock and Add to bag's behaviour are not part of it.

- `admin/studio/bookPanel.ts` (what each choice writes, pure) and `StudioBookPart.tsx` (the panel). `StudioPiecePanel.tsx` is the frame it
  shares with the shop page's Books. Settings listed under a piece: `pieceTabs.ts` › `book…`; `bookPanel.test.ts` fails when a book page
  setting or word is behind no piece, or behind two.
- The pieces are the older `productInfoBlocks` list, so designs, other book page layouts and history keep working. Extras, sets and gift
  card details travel with Add to bag when it moves.
- Two new values on settings that were there: `productContentPosition: "below"` (Big photo on top) and `productImageLayout: "stack"`
  (Photos in a column). `productPageStyle.ts` › `photosOnTop`, `photoColumnWidth`.
- `BookDetail.tsx`: each piece carries `data-pdp-piece`, which is how a click says where it landed (`previewBridge.ts` › `pieceOf`).
- The page every book uses changes the whole shop; another book page layout keeps its changes to itself (`bookScope`).
- The words on the button: the older setting `addToBagLabel` still wins over Text & labels, so the box edits whichever is in use.

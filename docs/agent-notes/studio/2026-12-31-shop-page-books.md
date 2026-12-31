# Books on the shop page, picked from pictures (31 December 2026)

Studio › Shop page › Parts › Books: nine ways to show the books, books in a row (computer and phone), and the pieces around them in the
owner's order. From the Colophon designer, redrawn for this shop's cards. Nothing set = the page exactly as before.

- `features/site/shopPage.ts` (first download, keep it small): the layouts, `shopPieces(design)`, the order a page can have. The search bar,
  the books and Show more always stay together; the title and category buttons always come before them.
- `features/site/ShopLooks.tsx` (downloaded only when used, through `frameShapes.ts`): how the other eight layouts and the owner's notes
  draw. `wallCells.ts` fills the wall without holes.
- `components/MainSite.tsx` › `drawPiece`: one place per piece. In Studio's preview each piece is wrapped in `data-shop-piece`, which is how a
  click says which piece it landed in (`previewBridge.ts` › `pieceOf`).
- `admin/studio/shopPanel.ts` (what each choice writes, pure) and `StudioShopPart.tsx` (the panel). Settings listed under a piece:
  `pieceTabs.ts` › `shop…`.
- Saved as `storefront.shopPieces`; the layout and the rest are ordinary settings: `shopPageLayout`, `shopWallLarge`, `shopRowPhotos`,
  `cardPriceLayout`. Category buttons, search and Show more keep the switches they always had; the eye writes those.
- The Parts list was wider than its panel (a grid column grew to its longest line). `studio-e2e` now fails if that comes back.

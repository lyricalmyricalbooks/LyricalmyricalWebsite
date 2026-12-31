# All pages, your whole website, and looks for the short pages (31 December 2026)

- **All pages** (`allPages.ts`, `StudioAllPages.tsx`) replaces the page list on the new screen: every page as a small picture, in three
  groups, with what is not published yet. Typing searches pages, collections and books, as the old list did. Pictures come from one hidden
  copy of the website that turns page inside itself (`pageCamera.ts`, `openInFrame`); `App.tsx` says when a page is drawn (`PageDrawn`).
  The old screen keeps its list.
- **Whole website** (`wholeSite.ts`, `StudioWholeSite.tsx`): the pages side by side with their parts. Drag a part within a page or to a page
  that can take it; what may go where, and why not, is decided only in `wholeSite.ts`. A click opens that part on its page.
- **Account, tracking, wishlist, page not found.** Layout, photo and colours are five keys on the page's own surface
  (`features/site/smallPageLook.ts`). Nothing set draws the page as it was; a photo layout with no photo does too, so picking one uses a
  cover until the owner picks a photo. Colours sit on the page's outer element, never on the header or footer. Order tracking also paints
  from settings of its own, so its colours go through `inSmallPageColours`.
- These pages have several moments (signed out, signed in, empty, with books). Studio asks for one with a preview step
  (`previewStep.ts`), read only inside the preview, on a made-up reader. Nothing there is saved.
- `404` is called "Page not found" everywhere in Studio, so searching "not found" finds it.

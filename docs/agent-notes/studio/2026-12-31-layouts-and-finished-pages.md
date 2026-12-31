# Layouts that keep everything, finishing touches, finished pages (31 December 2026)

- **Layout** at the top of a part's panel (`partLayouts.ts`, `StudioPartLayout.tsx`). A family is a list of kinds of section that hold the
  same words under other names. A pick maps what the new one has a place for; the rest waits in `section.kept` (settings) and each
  row's `kept`, which the shop ignores, and comes home when the layout changes back. A new kind of section joins by adding its
  names to the family. The raw `layout` / `look` select is hidden while the tiles show.
- **Finishing touches** (`components/finishingTouches.ts`, `StudioFinishing.tsx`): only CSS, scoped to the part, and "" until one is
  picked. An edge is a mask, and the next part moves up under it and gets the room back as a clear border, so no colours have to match.
  A part can be last of its run: `after()` finds what follows it on the shop, in the preview and before the footer. Photo shapes
  need `data-photo-frame` on the frame and `!important`, because a website can force square corners everywhere.
- **Colour sets of a page** (`colorSchemes.ts › pageSchemes`): a page can keep its own sets. The tiles in the panel, the pictures and the
  page all read them this way, so a tile never promises another colour than the page draws.
- **Add a page** (`finishedPages.ts`, `StudioAddPage.tsx`): seven pages, each the page's own words plus ordinary parts. Sample words say
  what to write and are never facts about the shop. A pick makes a draft in `pages` and puts the parts in the design draft under
  `page:<slug>`, so undo takes the parts away and leaves an empty draft page. "Put it online" counts the sample words left
  (`samplesLeft`). New sample words must start the way its pattern expects, or they are not counted.
- **Content width › Line up with the header** (`fm-line-up`): as wide as the header and a page's own words.

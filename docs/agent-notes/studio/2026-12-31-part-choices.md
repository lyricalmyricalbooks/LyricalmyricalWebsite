# Photos on phones, colours for one part, pictures in the right-click menu, settings that say why (31 December 2026)

- **A different photo on phones** (`PhonePhotoField.tsx`): kept beside the photo as `<field>__phone` with its own focus point
  (`site/mediaRef.ts › phonePhoto`), drawn by `ResponsiveImage`'s `phone` as a `<picture>`, so a phone loads only its own.
  Not offered for backgrounds, a video's still, or a photo that has a phone field already (`mediaLibrary.ts › phonePhotoFits`).
- **Colours and Space around it** sit at the top of a picked section (`sectionLooks.ts`). A picked set clears colours given one by
  one, in the same step. "Soft" and "Yours" are not in the saved list: the section carries their variables itself
  (`sectionRender.tsx`). Sets saved before Colour schemes 2.0 keep painting background and words only.
- Parts that paint a background or a photo shade of their own read `--part-bg`, `--part-text`, `--part-shade-rgb`. Never set
  `--overlay-rgb` on a part for this: card shadows use it too.
- **Right click** (`layoutPictures.tsx › layoutPicks`): the same pictures as the panels, each a named step to undo.
- **Settings that say why they do nothing** (`quietSettings.ts`): one line and, where there is one, a button back. A setting that
  only makes sense with another one is hidden instead (`visibleWhen`). To find them, make the choice first and try everything:
  `AUDIT_ONLY=header AUDIT_WITH='{"headerLayout":"boxes"}' node scripts/studio-control-audit.mjs`.

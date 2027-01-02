# Print touches (2 January 2027)

Title looks, print edges, a dotted background and photo touches: all CSS from `components/finishingTouches.ts`, picked in Finishing touches (`StudioFinishing.tsx`). Settings of a part: `titleLook`, `edgeShape` (dots, torn, ticket added), `dotGround`, `photoTouch`, `touchInk`.

- **Second colour (`touchInk`)** is one setting for the ink, strips, tape and the sheet under a print. Blank ink is the buttons' colour; on a part already in that colour it turns white or black (`inkOf`), which needs the real colours: `sectionRender.tsx` passes them.
- **Paper strips** are a `border-image` reaching past the words, not padding: a title sized to its longest word (`--word`, `--pl-word`) would break with padding, and a shadow left a hairline. They need the heading to be inline. A written page's heading is a box in some layouts, so there the words get a `span[data-strip]`.
- **Edges are cut out of the part** (a mask), so a part with no colour of its own gets the page's, and each part lies above the next one (`z-index` counts down, capped at 30, under the header's 50). Before this, two shaped edges in a row hid the first.
- The dotted edge shares its tile with the footer (`HALFTONE_DOTS`).
- On a written page the look is for its title only, never the headings inside the text. It has no movement or overlap tiles.
- Several photos side by side get smaller touches and one strip of tape each.
- A touch that would do nothing on a kind of part is not offered: `touchFits(key, type, settings)`.

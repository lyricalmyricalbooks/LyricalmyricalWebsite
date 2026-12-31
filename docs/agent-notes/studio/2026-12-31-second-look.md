# A second look at the designer upgrade (31 December 2026)

Review findings on the pull requests of plan 2, checked one by one and fixed together.

- `MegaMenuItem`'s panel is `position: fixed` and placed from where it really is: the links' row scrolls sideways (`navLineProps`), which cuts off anything absolute in it, and a blurred header is what "fixed" is measured from.
- A written page without parts of its own shows `design.page.sections` (`PageView.tsx`): `listOf` in `StudioEditor.tsx` says so for the whole website, and the check before Publish looks at one such page when that shared look changed.
- `shownAt` takes `designPublishedAt`: the scheduler keeps a design published after a campaign began.
- `openInFrame` gives the home state to the home address only; a category with it turned into Home.
- `partLayouts.ts` keeps word styles without a place under `~styles`, never among the new layout's own names.
- Studio links have `f=<piece>` for a piece of the footer, used by "Back to designer".

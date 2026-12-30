# Bring Colophon's designer to the website's Studio

**Asked for:** "Can we add all the improvements we made to the designer in colophon to the designer in my website?" The owner
then chose "Steps 1 to 4 first": "You get the new screen, settings and design tools; the header, footer and page changes wait
for another yes."
**Done means:** Studio opens in the new screen with the easier settings and design tools, every feature it had is still there,
the old designer is one click away, and the public website draws exactly as before until the owner presses Publish.

## Before starting

- [x] Reviewed `CLAUDE.md` and `tasks/lessons.md` (say back the layout; build all of a picked concept; a makeover covers every state)
- [x] Read the area guide(s): `src/app/admin/studio/CLAUDE.md`

## Plan

- [x] 1. Safety: number saved designs; `pnpm run test:pages` pictures every page before and after
- [x] 2. New screen: page fills the window; Parts, Add, Look, Find on top; panel opens on demand; saves by itself; old one kept
- [x] 3. Easier settings: sorted by the thing they change; Find in everyday words; right-click a part for its choices
- [x] 4. Design tools: Add and Look show the shop's real parts; own fonts; photo editor
- Not approved, not built: header/footer/book/shop page redraw and new styles (5), publish check and calendar (6)

## Verification

- [x] Tests, typecheck and lint for each step
- [x] `pnpm run test:pages` for each step: every page looks the same
- [x] Screenshots of Studio on computer and phone for each step

## Progress notes

- Step 1: 46 pictures (every public page, bag and checkout with a book, computer and phone) identical before and after.
- The new screen has no side menu and no second panel: the page fills the window and one panel opens on the left when needed.
- Step 2: while typing in a words field its row vanished (words were matched against the changed design). Fixed for both screens.

- Step 2 checks: 46 pages compared; the collection page on a phone differed once by a few pixels of menu scroll while the machine was busy, and matched when run again. No shop file changed.
- Step 3: the settings are the same ones, only sorted. A test proves none was lost or shown twice. Night mode's "done" message was white on white; fixed.

## Review

Steps 1 to 4 are built. The public website draws the same: 46 pages, computer and phone, compared at every step. All 117 Studio
browser checks pass, in the new screen and the old one. The old designer is one click away under Theme actions.

- Step 4: a section in Add is made once and used for its picture, the try-out and the add, so what is shown is what arrives.
- Own fonts and the photo editor read files through the server, because browsers refuse them straight from Storage.
- The submissions page on a phone differed once in the menu's scroll while the machine was busy, and matched when run again.
- Left for the owner to say yes to: steps 5 and 6. Not tried: a real font file and a real photo in the live admin (needs the owner's sign-in).

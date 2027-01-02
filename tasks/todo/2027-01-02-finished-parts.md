# One set of finished parts, shared with the inventory app

**Asked for:** "Do #1,2,3 also do this for my website please" and "Perhaps my website and inventory app should share #1,2,3"; the look picked on 2 January 2027: "Both together" (Colophon's parts, with covers, drawn invoices and the book's colour).
**Done means:** both apps draw a page top, list, form, pop-up, menu and empty page from the same sheet, new screens can't bring their own, and the old screens have moved onto them.

## Before starting

- [x] Reviewed `CLAUDE.md` and `tasks/lessons.md` (one big title, a page never repeats its title, "all pages, all sub pages, all pop-ups")
- [x] Read `src/app/admin/CLAUDE.md` and `look/README.md`

## Plan

- [x] 1. `look/one-parts.css` and the drawings, the same files in both apps, checked by their fingerprint
- [x] 2. Empty, failed and loading pages drawn with them, by changing the three components every page already uses
- [x] 3. `riso/parts.test.ts`: the number of lists, pop-ups, menus and empty lines drawn by hand can only fall
- [x] 4. The owner's taste on file (`docs/design/taste.md`) and a design judge that sees only pictures
- [x] 5. Lists and tables: the shared corner, headings and names; bigger covers in Inventory
- [x] 6. Pop-ups and questions: one change in `Dialog`, so all of them have the coloured top
- [x] 7. Forms and buttons: labels as on the shared form; buttons and fields already matched

## Verification

- [x] `pnpm test`, `pnpm run typecheck`, `pnpm run lint`
- [x] Pictures of empty, failed and loading pages, day and night, looked at by the design judge
- [x] Phone pages are drawn by the phone app's own kit and are unchanged

## Review

The pages changed by editing what draws an empty page once, not page by page. A page with nothing at all in it (Books,
Customers, Inventory) now shows the picture in place of its zeros and filters. Steps 5 to 7 came in a second pull request. They change the
parts every page already uses (`Dialog`, `.rp-table`, `.rp-field`), not the pages. Studio's own pop-ups and the phone app keep
theirs. The screen compare needs `display=optional` fonts to load: the finder blocks Google's fonts, so add Archivo by hand
before judging type from its pictures.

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
- [ ] 5. Lists and tables (next pull request)
- [ ] 6. Pop-ups and questions
- [ ] 7. Forms and buttons

## Verification

- [x] `pnpm test`, `pnpm run typecheck`, `pnpm run lint`
- [x] Pictures of empty, failed and loading pages, day and night, looked at by the design judge
- [x] Phone pages are drawn by the phone app's own kit and are unchanged

## Review

The pages changed by editing what draws an empty page once, not page by page. A page with nothing at all in it (Books,
Customers, Inventory) now shows the picture in place of its zeros and filters. Steps 5 to 7 follow in their own pull requests.

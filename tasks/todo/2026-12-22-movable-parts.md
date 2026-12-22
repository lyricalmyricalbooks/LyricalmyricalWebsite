# Make the built-in shop parts movable in Studio

**Asked for:** "my website still has built in parts that I can't change with the shop designer, the shop designer also needs a serious upgrade"
**Done means:** each page's built-in blocks can be moved, hidden where that makes sense, and have sections put between them; the Artists pages are in the designer. The bigger designer upgrade is shown as pictures before it is built.

## Plan

- [x] Audit every page in the Studio fixture
- [x] `features/site/pageParts.ts`: built-in parts as entries in each page's section list; untouched designs draw as before
- [x] Storefront pages draw through `components/PageStack.tsx`
- [x] Studio list: part rows with drag, up/down, hide, open settings
- [x] Artists and artist pages as designer pages
- [x] Tests, browser check
- [x] Fresh-context review (parts protected from duplicate/bulk actions, unique ids, insert position fixed)
- [ ] PR, merge
- [ ] Mockups of the larger designer upgrade for Julian to choose from

## Review

Dragging the newsletter box above the book grid reorders the preview; book page and artists pages list their parts.
A page stores no part entries until the owner moves one, so live pages do not change on deploy.

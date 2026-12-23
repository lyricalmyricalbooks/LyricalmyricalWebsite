# Page layouts for custom pages

**Asked for:** "giving me more options to style pages like your example in #2" (the open call page as a poster page).
**Done means:** the owner picks one of six layouts for any custom page in Studio, and the shop draws it on phone and desktop. Pages without a layout don't change.

## Before starting

- [x] Reviewed `AGENTS.md` and `tasks/lessons.md`
- [x] Read the area guides (`studio/CLAUDE.md`, `features/site/CLAUDE.md`)

## Plan

- [x] 1. Pure helpers: layout list, lead picture, Index rows (`features/site/pageLayouts.ts`)
- [x] 2. Draw the layouts from `PageContentSection` (`components/PageLayout.tsx`, `styles/page-layouts.css`)
- [x] 3. Studio: picture picker on the page's list and in Page content settings; key facts as blocks; hide settings a layout doesn't use
- [x] 4. Notes, release note, tests, Studio browser check

## Verification

- [x] Tests, typecheck, lint, build
- [x] Existing pages (About, Stockists, Open call, Contact, Submissions) measured element by element against `main` at 1440 and 390 px: identical
- [x] Screenshots of every layout on real page text, desktop and phone, no sideways scroll
- [x] Studio browser check: pick, fill in, save draft, preview, back to Classic

## Review

A layout is one setting (`pageLayout`) on the Page content section, so it works for one page or for the shared Custom pages
template, and Undo, drafts and themes come for free. Layouts fill the header's width and use their own title size, because the
site-wide page look (38px title, medium column) would flatten them; "Style this page on its own" brings the page's own column
and text width back. Not done: applying a layout to the owner's pages, which is his choice.

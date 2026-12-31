# The website's designer, up to Colophon's level (second plan)

**Asked for:** "I want you to continue improving the websites designer, getting it to the same level as what we have done for the colophon designer. Obviously I am not using the starter websites I have my own website style for the website, please give me a plan" (31 December 2026). Plan: https://claude.ai/artifact/MS4ZJePxKddAud6d6BqY3N, approved the same day: "All seven, in order".
**Done means:** every step below is live, the shop looks the same until the owner publishes a change, and the old designer is still one click away.

## Before starting

- [x] Reviewed `CLAUDE.md` and `tasks/lessons.md` (relevant: check every width, judge with realistic records, short admin words)
- [x] Read the area guides: Studio, storefront

## Plan

- [x] 1. Header and footer picked from pictures
  - [x] Header and menu: fifteen layouts, colours, pieces, one menu list, the phone beside the page
  - [x] Footer: thirteen layouts beside the footer the shop has now, its links in named groups
- [x] 2. Shop page and book page, piece by piece; artist pages and Bookshops
- [x] 3. Click words or a photo and change them there
- [x] 4. See every page
- [x] 5. Before and after at Publish, a calendar, faster opening
- [x] 6. Admin and designer lead to each other
- [x] 7. More parts to build pages with

## Verification (each step)

- [x] Tests, typecheck, lint
- [x] `pnpm run test:pages`: every page the same as `main`
- [x] `pnpm run test:studio` with new checks for the step
- [x] Screenshots with the shop's real design, computer and phone

## Progress notes

- Step 1, header: notes in `docs/agent-notes/studio/2026-12-31-header-and-menu.md`.
- Step 1, footer: notes in `docs/agent-notes/studio/2026-12-31-footer.md`.

## Review

All seven steps are built, each in its own pull request (#1102 to #1113, then this one). The old designer stays one click away until
the owner says the new one is good. Left out on purpose: website starters, bookings and classes, languages and the chat helper.
What helped most: drawing every choice with the shop's own design and books. It showed faults that sample data hid, such as
corners forced square, a page with its own colour sets, and long words cut in two.

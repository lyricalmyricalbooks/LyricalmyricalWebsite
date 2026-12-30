# Screen finder

A redesign is not finished until every screen has been looked at and the screen compare is clean. These tools find them.

## The list

`lists/<admin|studio|storefront>.txt` holds every page, tab, pop-up, menu, fold, question, email and printed page the code
can produce. `check.test.mjs` (part of `pnpm test`, so CI's `test` job) fails when the code gains one that isn't on it.
Add it with:

```bash
node screens/run.mjs admin list --write     # or studio, storefront
```

## Before a redesign

All three run on the real pages with made-up records (`scripts/admin-shots` for Firestore, `studio-fixture.html` for
Studio), never the live shop.

```bash
node screens/run.mjs admin find  --out /tmp/before/admin   # presses everything; writes map.json and missed.json
node screens/run.mjs admin shoot --out /tmp/before/admin   # day, night and phone pictures of every screen found
```

`find` is time-boxed (`--minutes`, `--per-page`); a full admin run takes about an hour. `missed.json` names what it did not
open and why: the compare lists those, and each needs looking at by hand or a line in the reasons file. Running
`find --pages orders,messages` or `find --recipes` adds to an earlier map.

What pressing around can't find has written steps in `recipes/<app>.mjs` (by the buttons' own words), with the records
they need behind `?finder=1` in `scripts/admin-shots/seed.js`, so ordinary admin screenshots stay as they were. When a
label changes, or a new pop-up shows up in `missed.json`, add or fix its recipe; `CANT_OPEN` there holds the ones nothing
on a practice copy can bring up.

## After a redesign

```bash
node screens/run.mjs admin shoot --out /tmp/after/admin --map /tmp/before/admin/map.json --after
node screens/compare.mjs /tmp/before/admin /tmp/after/admin --scope orders,catalog --reviewed reasons.json
```

`compare.mjs` writes `report.html` (before and after side by side) and ends with an error while any screen in scope did not
change and has no written reason, still uses a colour, font or corner the redesign replaced, or can't be reached any more.
`reasons.json` is `{ "screen name": "why it stays" }`; show the owner those reasons.

The shop has no night mode of its own, so its night pictures match its day ones.

## Corner sizes

Admin and Studio sheets take every corner from `src/app/admin/riso/corners.css` (`corners.test.mjs` fails on a typed size).
Shoppers' corners are set in Studio. Not covered: a few `rounded-*` classes and inline styles in admin `.tsx` files.

Near-duplicate sizes the owner could later even out (uses on 30 December 2026). Nothing has been evened.

| Looks like one size | In use today (uses) | Could become |
| --- | --- | --- |
| Tiny marks | 2 (2), 3 (9), 4 (23), 5 (20) | 4 |
| Small parts | 6 (41), 7 (10), 8 (50), 9 (15) | 8 |
| Fields and rows | 10 (32), 11 (5), 12 (69), 13 (13) | 12 |
| Tiles | 14 (82), 15 (3), 16 (68), 17 (1) | 14 or 16 |
| Cards | 18 (88), 20 (52) | 18 |
| Large panels | 22 (47), 23 (1), 24 (27), 25 (1), 26 (8), 28 (6), 34 (1) | 24 |
| Pills | 99 (11), 999 (210) | 999 |

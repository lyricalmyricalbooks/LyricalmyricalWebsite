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

Admin corners come from `src/app/admin/look/one-style.css` (tile, small, field, pill); Studio's own sizes are named at the
top of `src/app/admin/studio/studio-look.css`. `look/oneStyle.test.ts` fails on a typed size. Shoppers' corners are set in
Studio. Not covered: a few `rounded-*` classes and inline styles in admin `.tsx` files.

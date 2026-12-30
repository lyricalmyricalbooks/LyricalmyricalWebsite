# Screen finder (one-shot redesign tools)

**Asked for:** give the repo tools so a later full redesign misses no screen. No visual change. Owner approved the plan.
**Done means:** the code's screens are listed and guarded by a test, they can be photographed and compared on practice
copies, and admin corner sizes come from one place with today's values.

## Plan

- [x] 1. Screen lists from the code, with a test (`screens/check.test.mjs`)
- [x] 2. Finder, shooter and compare on the practice copies (admin, Studio, shop)
- [x] 3. Admin and Studio corner sizes as named variables, with a test
- [x] 4. Trial: loud change, compare, revert
- [x] 5. Guide line, release note

## Review

- Copied and trimmed from the platform's finder. New here: tabs, portals, menu openers and the browser's own boxes are on
  the lists; the shop runs on the admin's made-up records (`scripts/admin-shots`), so no live data is read.
- Corner sizes: 15 sheets rewritten mechanically; putting each value back gives the old files byte for byte.
- Throwaway pop-up: the list test failed and named it; removed.
- Trial (canvas colour only, 19 screens): every full page changed and the compare named the 7 pop-ups and menus as
  unchanged; with corners flattened too, all 19 changed. Reverted.
- First full run opened 5 of 84 admin pop-ups and none of the 43 questions. Cause: the finder froze the page's whole
  clock to hold the date still, which also froze animations, so every pop-up and menu that fades in stayed see-through
  and read as closed. Now only the date is held. Also: saved filters are cleared between loads, and a question whose title
  has no plural "s" is now matched.
- With recipes and richer practice records, the admin run opens 76 of 84 pop-ups, 36 of 43 questions and 18 of 24 menus;
  `missed.json` says why for the rest (server-only, phone-only, AI off).
- Limits: tabs, folds and in-page views are less complete (pressing around is time-boxed); shop section types the made-up
  records don't use are not photographed; the shop has no night mode.
- `pnpm run build`: the bundle built; the prerender step afterwards needs a browser path this machine doesn't default to
  (CI runs the bundle step only).

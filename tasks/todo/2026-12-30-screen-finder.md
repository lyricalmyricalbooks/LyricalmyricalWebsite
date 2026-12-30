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
- Limits: the finder is time-boxed and leaves many rare pop-ups, tabs and questions unopened (named in `missed.json`
  with why). Shop section types that the made-up records don't use are not photographed. The shop has no night mode.
- The finder's full runs happened while the machine was heavily loaded, so they opened fewer screens than they should.
- `pnpm run build`: the bundle built; the prerender step afterwards needs a browser path this machine doesn't default to
  (CI runs the bundle step only).

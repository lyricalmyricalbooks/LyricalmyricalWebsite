# The Assistant can do everything in the website app

**Asked for:** "next phase of the agentic layer, it has to absolutely do EVERYTHING in the apps, fully everything"
**Done means:** every button in the admin can be asked for in words; each change waits for the owner's yes, and what can't be undone has its own named button.

## Before starting

- [x] Reviewed `AGENTS.md` and `tasks/lessons.md`
- [x] Read the area guides: functions, admin, shared, Assistant notes

## Plan (approved 23 December 2026, all eight steps)

- [x] 1. Everything about a book
- [x] 2. Orders and customers (return steps moved to 7: they can't be undone)
- [x] 3 and 4. Inventory app: sales, costs, shops, invoices, authors (receipts and bank follow there)
- [x] 5. The website itself
- [x] 6. Settings
- [x] 7. What can't be undone, one named button each (website; the inventory app follows in its own repository)
- [x] 8. Whole days of work, and the automatic list of every button (`node scripts/everyButton.mjs`)
- [x] 9. Teach the Assistant what that list shows it can't do yet

## Verification

- [x] Tests, typecheck and lint
- [x] Screenshots, phone and desktop, day and night
- [ ] Practice with the real AI (from the admin, after the release)

## Review

Steps 1 and 2 are unit-tested on a made-up shop. The real AI's practice has to be passed again after the release; until then the Assistant only answers questions.

Steps 5 and 6: each kind of change is applied and undone in tests on a made-up shop; the cards were looked at with sample data on phone, desktop and at night. No real setting was changed while testing.

Step 7: every act is put up, pressed and ended in tests on a made-up shop, including a press after something moved, a second press, a dropped connection and a gift card whose answer was lost. The browser side runs the admin's existing calls, so no new payment path was added. The cards were looked at with sample data on phone, desktop and at night. No real refund, email, label or deletion was made.

Step 8, first part: getting the day's orders out and launching a book are planned, agreed to and planned again in tests on a made-up shop; the cards were looked at with sample data on phone, desktop and at night. No real order was packed or sent and no book published.

Step 8, second part: 188 ways to change something in the admin are listed, 72 of them the Assistant does, 20 are always the owner's own and 53 are still to teach. The practice of 23 December marked several right answers wrong (its marking compared words and made-up ids that differ each time); that is fixed, with tests, and the real misses were answered in the instructions.

Step 9: the last 53 are taught, so nothing on the list is left out except what is always the owner's own. Each one is put up and pressed in tests on a made-up shop, and the file and typed-word cards were used in a real browser with sample data on phone, desktop and at night. No real backup was put back, no file uploaded, no design planned and no stock copied; those go through the calls the admin's own screens already use.

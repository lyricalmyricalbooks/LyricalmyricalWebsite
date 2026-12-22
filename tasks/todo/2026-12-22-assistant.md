# Website Assistant and its link to the inventory app

**Asked for:** "i want to lyricalwebsite to have a robust agentic layer that is able to connect to the inventory agentic layer" (plan approved 22 December 2026, all six steps)
**Done means:** the owner can ask about both apps and approve changes from one place, each app can leave the other a request, and nothing is live until its practice test passes.

- [x] 1. Off switch and made-up shop
- [x] 2. Look-ups in both apps, about 60 practice questions
- [x] 3. Website changes with yes, no and undo (server)
- [x] Screens (the owner picked "Chat first")
- [x] 4. Requests between the apps
- [x] 5. What needs you today (Today, on the Assistant page)
- [x] Drafted replies to customer messages (choice B: drafts only, the owner sends)
- [x] 6. Jobs across both apps (price in both, new book in both, fair prep)

## Review (server part)

`pnpm test`, typecheck and lint pass. Claude's real answers are not proven yet: the practice test needs the live key and runs from the admin once the screen exists. Left out on purpose: hiding or approving reviews (not in the approved list).

## Review (screens)

Checked in a real browser at desktop and phone width, day and night: ask, prepare, yes, undo, practice, switch on, side chat. All on made-up data. The practice test on the live key is still to run, from the admin.

## Review (requests between the apps)

Both directions are tested on made-up data: the website's server code with an in-memory copy of each database, and the inventory app's Approvals in a real browser. Not proven: the two live apps talking to each other, which can only be tried once both are out and the owner switches the Assistant on.

## Review (drafted replies)

Tested on made-up messages: no tools in the request, the customer's details taken out, strange links blanked, nothing written while it is off. Checked in a real browser at desktop and phone width: draft, put in the reply box, focus lands there. Claude's real wording is not proven until it runs on the live key. The Messages page now stacks when the side chat narrows it; before, the open message was cut off.

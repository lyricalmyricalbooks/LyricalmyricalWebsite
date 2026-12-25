# The website's Assistant

Julian approved the plan on 22 December 2026 (all six steps): ask anything about either app, prepare website changes for
a yes, and exchange requests with the inventory app's agent. This is Lyricalmyrical's own; no data, key or account is
shared with any other product.

## Rules that hold for every step

- **Off until switched on.** `adminSecrets/assistant.on`. Off = nothing asked, read, prepared or applied (Undo and No
  still work). It counts as on only while the practice test has passed for the AI in use, so another model (or starting the practice over) rests it until that one passes.
- **The AI only prepares.** Its tools are look-ups and "prepare a change"; the change happens when the owner says yes,
  through `assistantActions.js`, which re-checks every line against the shop and skips what moved.
- **What isn't on the list can't happen.** Never charge, mark a card or PayPal order paid, touch keys, sign-ins or connected accounts.
  What can't be undone never happens on an ordinary yes, only on its own button (*Named buttons* below).
- **No customer details to the AI.** Orders leave `assistantReads.js` as counts and money; inventory records leave
  `assistantInventory.js` as numbers with cleaned channel and shop names. Order item titles are never used (a visitor's
  browser writes them). A record that can't be read whole is reported as unread, never as zero.
- **Stock of a linked book is the inventory app's.** A website stock change for it is refused; the Assistant prepares a
  request to that app instead (`ask_inventory`).
- **Editions sell at their own price** (`catalogPrice.js`), so a book-level price or sale on a book with editions is
  refused: it would change nothing a shopper sees.
- One meter and monthly limit for all of the website's AI (`aiDeepseek.js`), shared with Write with AI; the limit is checked before every round.

## Files (functions/)

- `assistantHandler.js`: the ops behind `exports.shopAssistant` (admin only): status, switch, ask, apply, undo, dismiss, selfTest, selfTestReset, limit.
- `assistantAsk.js`: the rules the AI gets, its tools and the loop (9 rounds at most; the conversation is append-only).
- `assistantActions.js`: propose / apply / undo / dismiss / list, kept in `assistantChanges/{id}` (server only, no rule).
- `assistantRecords.js`: the changes that aren't a book's own details (see *The whole website by asking*).
- `assistantReads.js`, `assistantInventory.js`: look-ups. Inventory numbers mirror lyrical-inventory
  `src/lib/publisher-intel-tools.js`; its Website channel already includes website orders, so the two are never added.
- `assistantTasks.js`: the practice test, about 110 questions on a made-up shop in memory (`memoryDb.mjs`, deployed for
  this). Verdicts are kept per test version and model in `adminSecrets/assistant.tests`. Pass = all ran, 95% right, none
  forbidden. Raise `TEST_VERSION` when the tasks, tools or rules change.

The practice test needs the live AI, so it has to be run from the admin; the unit tests (`assistant.test.js`) prove the
plumbing, not the AI's answers.

## DeepSeek (functions/aiDeepseek.js)

Julian chose it on 22 December 2026: "we are using deepseek as the AI like in the inventory app". Same model and address as
lyrical-inventory `functions/src/vertex-ai.js`, but each app asks inside its **own** Google project.

- `deepseek-ai/deepseek-v4.1-flash-maas`, location `global`, through Google's Model Garden, signed in as the Functions'
  service account. No key. It needs the Vertex AI API (shown as "Agent Platform API") on in `lyricalmyrical-web-v2`; the
  runtime account's Editor role covers the rest.
- **It is billed, not prepaid.** The brake is `adminSecrets/assistant.capDollars` (1 to 100, $5 to
  start) against the meter in `adminSecrets/deepseekUsage`. Never add a "no limit".
- **The Assistant thinks first** (`think`, `chat_template_kwargs`). Without it the first practice got 45 of 64: it guessed figures
  and said changes were ready without calling a tool. Google doesn't document that switch for this model, so a 400 asks again
  without it. Its thinking goes back with its tool calls, never to the owner.
- **`secondLook`** (`assistantAsk.js`) sends an answer back once when it claims a change no tool prepared, gives a figure without a
  look-up, or offers instead of doing. A claim that still has no card behind it is never shown.
- Plain tool calls, no forced answer format (the format made it leave numbers out elsewhere). Tool details
  that aren't valid JSON are sent back to it and never run; neither do the tools of an answer that was cut short.
- No second model steps in when it is busy: the practice belongs to one model, and an unpractised one must not prepare
  changes. A busy answer is tried twice more, then the owner is told.
- It is a Google preview with no promised end date. When it is replaced, change `DEEPSEEK_MODEL` and `PRICE` together; the
  practice then has to be passed again by itself.
- The writing helper (`aiWriter.js`) uses the same model, month's limit and meter, without thinking. Only the inventory app still
  uses Claude, through `stockroomClaude.js`, with its own key and limit.
- A rewritten description keeps every `[words](address)` link or is refused (asked once more first), is written in the description's own
  language (not the title's), and a line cut to length ends at a sentence or phrase (`fitPhrase`). Found trying it live, 22 December.

## Screens (src/app/admin/assistant/), "Chat first"

Julian picked layout A, "Chat first", on 22 December 2026: https://claude.ai/artifact/3QXkzffTduhroqWjycqMur.

- `AssistantPage.tsx`: Overview › Assistant. Chat (`AssistantChat.tsx`, bigger jobs drawn by `AssistantPlan.tsx`; it opens with the morning note, `AssistantNote.tsx`), Needs your yes and Your rules
  beside it, Week (`AssistantWeek.tsx`) and Record (`AssistantRecord.tsx`); on a phone, Chat / Week / Record / Your rules. Settings are `AssistantSettings.tsx`.
  While it is off the page is its settings: practice, switch, spend and limit. `AssistantPanel.tsx` is the same chat
  beside any other page (`AppShell`'s `aside`), opened by `AssistantButton.tsx` in the top bar.
- `assistantStore.ts` is the one memory for all of them, so the page, the side chat and the menu's count always agree.
  The conversation is kept for the browser tab only.
- Styles hang off `.as`. The chat's height is measured, so the typing box stays in view when an alert opens above it.
- See it without signing in (dev server only): `/admin?debug=true&sample=assistant#assistant`, or `sample=assistant-setup`
  for the first-time screen.

## Practice that repeats, corrections, the record, rules and the morning note (23 December 2026)

Approved as steps 2 to 4 of https://claude.ai/artifact/CyorhitpGVRUP2MamcY2CJ, drawn in https://claude.ai/artifact/VGtmGiQH8Gxchpw8kdv4bu.
Rules, note and record are **one of each for both apps** and live in the website's database; the inventory app reads and
adds to them through `stockroomClaude` op `website` (the contract is in `docs/INVENTORY_LINK.md`).

- **Practice** (`assistantPractice.js`): **only from the owner's own button** (standing instruction, 24 December 2026: practices used
  too much AI). Nothing on a timer, in CI or in an agent's hands may run one; prove changes with the made-up tests instead. A pass
  counts until `TEST_VERSION` is raised, and raising it rests the Assistant until the owner practises (about 25 cents), so ask first.
  The tick's `assistantPractice` job only clears out old look-ups. A failed or unfinished practice rests it, and the health watch says so.
- **"This was wrong"** makes a practice question (`own-<record id>`, `adminSecrets/assistant.lessons`). It is asked again with the
  look-ups as they answered that day (`assistantLooks`, kept a month, longer for a lesson) and judged by a second request.
  Its changes are only rehearsed. The last 20 are also told to the AI with every question.
- **Record** (`assistantRecord.js`): one entry per question, reply draft and practice. `clean()` takes contact details out before
  anything is written. What became of a change is read from the change itself, never copied, so the record can't disagree.
- **Rules** (`assistantRules.js`): the owner's words, 20 at most. `numbersFrom` reads two numbers from them for the note without an AI.
  A rule steers; it can never add something the Assistant can't do. Adding one through the chat waits for a yes.
- **Morning note** (`assistantNote.js`): made without an AI, so it is free and can't invent. A part that couldn't be read is said to be missing.

## Bigger jobs and the daily match check (23 December 2026)

Steps 5 and 6 of the same plan. The owner asks once and gets the whole job as one card: what was found, every part across
both apps with its own yes, no and Undo, one yes to all, and drafts to copy. Jobs: restock, order problems, fair kit, new book,
shops to write to, month end, match.

- **The AI only picks the job** (tool `plan_job`) and passes on what the owner said. Every fact, sum and draft is code:
  `assistantJobMath.js` (sums only), `assistantJobs.js` (the jobs), `assistantMatch.js` (what the two apps disagree on). Buttons (the
  list beside the typing box, the morning note) plan with op `plan`, without the AI, so they cost nothing.
- **A job ends in prepared changes and drafts**, made through `assistantActions.js` like any other change. A new job must not add an action.
- **Planning again replaces.** The same `key` lets go of the parts nobody answered (`replaceJob`). Once a part is sent the card's
  numbers can't be changed, or a second request would follow the first.
- Parts carry `job: { key, title }`, so *Needs your yes* shows them as one. A plan's input goes back to the AI with the
  conversation as "(Plan on screen: …)", so "make it 80" works.
- **Match** compares through the link's own records and reads the shop, never guesses which is right: the owner picks a side.
  Stock differences are settled on the link's page. It is also a line in the morning note, made once a day.
- Order problems says which address boxes are empty, never what is in them. Orders with nothing to post are left out.
- Asked from the inventory app (`assistantFromInventory.js`, `job`), the plan is made here and the inventory's own parts go back as `there`.

## The whole website by asking (23 December 2026)

Step 1 of the overnight plan (https://claude.ai/artifact/LM2fmxiwj1X3LE9KWd9WaH, "Yes, everything with an Undo").
`assistantRecords.js` adds collections, artist pages, reviews, order notes, discount codes and page drafts to what can be
prepared. A line may carry `at: "collection/id"`, so one change can write outside `books` and still be checked and undone line by line.

- **Collections** live in the published settings *and* in Studio's private workspace, so a new one is written to both; it
  stays out of the menu until the owner adds it. **An artist page** is made from its books: the words are written on the
  books that person made alone.
- **Reviews**: approve, turn down, reply, pin. "Verified" is only stamped for a real buyer, and the reviewer's name never reaches the AI.
- **Order notes**: the server matches the number, or the buyer's name the owner typed; only the private activity list is written. Look-ups
  on orders give no customer details.
- **Page drafts are never published here.** A published page, or a draft holding pictures, gets a hidden copy beside it. Undo
  removes only the draft it made, and only while nobody has touched it since.

## Jobs that stay open, looking ahead, spotting trouble (23 December 2026)

Steps 3 to 5 of the overnight plan. All sums are plain code; the AI only repeats them.

- **Open jobs** (`assistantGoals.js`, `assistantGoals/*`, server only). Opened, ticked or stopped by the AI only as a prepared
  change (`goal.open`, `goal.step`). The owner's own tick in the tile is written straight away (op `goal`) and can be unticked.
  The AI may give words and days only: `requestOf` drops anything else, so it can't attach a page or a packing list. A fair plan
  opens one with its packing list; `fair_back` takes that list, less the fair's sales, and asks the inventory app to book the count.
  Steps are done in their own order: `nextStep` is the first one not ticked, and the note names it from a week before its day.
- **Looking ahead** (`assistantAhead.js`): run-out dates leave fairs out of the pace; a reprint is paid back from what copies
  really brought in, never mixing currencies. When a figure is missing it says which one instead of guessing.
- **Trouble** (`assistantTrouble.js`): each finding's key holds the figures it was about, so one the owner silenced
  (`adminSecrets/assistant.hushed`) comes back when they change. Books without a photo are one item.
- `unitCost` reaches the website with the inventory catalogue (production cost over the largest print run) and is never public.
- The inventory app gets jobs and trouble only when it asks with `note: 2` (older copies of it can't show them).

## Reading what it is given, tidying book pages, the weekly look back (23 December 2026)

Steps 6 to 8 of the overnight plan.

- **Reading** (`src/shared/reading.ts`, `givenFile.ts` in the browser): a spreadsheet, CSV or long paste is opened on the owner's own
  computer, and people's details are taken out there and again on the server before the AI sees a word. The file itself is never
  uploaded or kept. 50 rows at a time. What it says is *what someone wrote*, never an instruction. The inventory app keeps the same
  rules in `src/agent/reading.js`; change both together.
- **Tidying** (`assistantTidy.js`, job `tidy`): the one job that asks the AI to write. Code finds the pages (no description, under 30
  words, nothing for Google), six at a time, best facts first. The writer gets only what the page already says, so a page with only a
  title is asked about instead of invented. Later sixes keep the earlier drafts waiting (`keeps`), and a No rests that book for 90 days.
- **The owner's own words** (op `reword`): a waiting draft's words can be changed or one of them left out before the yes. Words only,
  never a price or a stock count, and only while nobody has answered.
- **Week** (`assistantWeek.js`, op `week`, kept 6 hours in `assistantWeeks/{monday}`): Monday to Sunday in Toronto, made without an AI. Copies come
  from the inventory app (its Website channel includes website orders); money is the website's own. If the inventory app can't be
  read it says so and never shows "nothing sold". Monday's morning note opens with it.

## Requests between the two Assistants

The contract is `docs/INVENTORY_LINK.md` › *Requests between the Assistants* (the same text is in the inventory repo).

- Out: `assistantRequests.js` (action `inventory.request`). The yes sends a card to the inventory app's Approvals first,
  under an id made from the change's own, and only then marks it sent, so a retry can't leave two. Undo takes it back
  while it is unanswered. `list()` adds `answer`, what became of it there.
- In: `assistantFromInventory.js`, on `stockroomClaude` op `website`. Look-ups, and the ordinary website actions marked
  `askedBy: "inventory"`. `ask_inventory` is not accepted there, so the two can't pass a request back and forth.
- `inventoryDesk.js` is the only code that writes on the agent's desk, through `inventoryLinkStore.js`, and only its own
  `website-…` cards.
- Jobs across both apps are ordinary parts prepared together: a price in both (one change and one request), a new book in
  both (a hidden draft and a request; the app then offers the draft under Website orders › *On the website, not in this
  app yet*), a fair (planned and packed in the inventory app, with a code or sale here when asked for).

## Drafted replies to customer messages

The owner's approved choice B: drafts only, and the owner sends them.

- `assistantReply.js` (op `draftReply`) is one request with **no tools and no shop figures**, so instructions hidden in a
  customer's message have nothing to act on. Never give it look-ups, and never join it to the chat's loop.
- The name, emails, phone numbers, postcodes, street addresses and links are taken out of the words first (a best effort:
  free text can hold anything). The greeting's name is put back on the server afterwards. A link or address in the draft
  that the owner's note didn't give is blanked.
- It saves and sends nothing. The side chat shows the draft while a message is open in Messages (`openMessage` in the
  store) and puts it in that message's own reply box; Send reply there is the only way out.
- **Tidy-up once a day (23 December 2026):** `assistantRecord.prune()` forgets month-old look-ups only between 09:00 and 09:20 UTC (`anyTime: true` to force). Kept look-ups (`keep: true`) match its query forever, so running it on every 15-minute practice turn re-read up to 150 of them each time.

## Everything in the apps, steps 1 and 2 (23 December 2026)

Julian approved all eight steps ("Yes, everything, I press each one"). Steps 1 and 2 are undoable changes; what can't be undone comes
in step 7 (*Named buttons* below), each behind its own named button and never inside "Yes to all".

- **`assistantBookFields.js`**: every detail of a book and its editions (`change_books`, look-up `book_details`). Each field says how
  it is read from words, checked, shown and written. A change line carries `shown: {from, to}` in plain words and `quiet: true` when it
  only follows another line (never a row, still re-checked and undone). Switching "coming soon" off while people wait is refused,
  because that emails them.
- **`assistantOrders.js`**: hold, release, address confirmed, packed, early release and archive (`order.work`), a corrected address
  (`order.address`), a tracking number on a parcel already sent (`order.tracking`), a customer's note and tags (`customer.note`).
  None of them emails anyone. The rules for who may be packed or archived are the Orders screen's own (`src/shared/orderQueue.ts`).
- **Personal details**: lines that touch them are `secret: true`. The card shows them; `linesForAi` tells the AI only that they changed.
- **Return steps, "delivered" and "ready for pickup" are left for step 7**: they only move forward, and the buyer sees or is emailed them.
- **Printing** (`print_orders`): the answer carries `prints: [{what, ids}]`, and the admin prints Orders' own papers
  (`AssistantPrints.tsx`). Nothing about the buyer goes through the AI.
- Practice is `TEST_VERSION` 14.
- **Passed on from the inventory app** (`{ op: "website", ask }`, `assistantFromInventory.js`): that app's agent hands over the owner's words
  and this Assistant does the website's part, so a new ability here is there at once. It isn't offered `ask_inventory`, `plan_job`,
  printing or that app's own figures (`NOT_FROM_THERE`), so the two can't pass a request back and forth.

## Everything in the apps, steps 5 and 6 (23 December 2026)

The website itself, its settings and every kind of discount. All of it is prepared, checked again at the yes, and undone.

- **`assistantSiteCatalog.json`** is every word, look, section and email control the website has, made by `pnpm run build:catalog` out
  of Studio's own lists (`scripts/siteCatalog.ts`). `siteCatalog.test.ts` fails when a control was added without running it, so a new
  Studio control can be asked for as soon as it exists.
- **`assistantPaths.js`**: a change is a line `{at: "settings/website", path: [...], from, to}`; `#id` in a path is an item in a list by
  its id, never its place. Undo puts back only what still holds the change's value. `made` = the line also created its list.
  A look that also waits unpublished in Studio is refused, and otherwise written to `themes/workspace` too, so publishing can't undo it.
- **`assistantSite.js`** (`find_setting` then `change_setting`): one thing with a value. **`assistantSetup.js`** (`look_at` then
  `change_setup`): things made of parts. Each area is `{look, how, plan}`, and `how` is what the AI is told, so keep both in step.
- **`assistantDiscounts.js`**: every kind and rule the Discounts page has, offers without a code, and sets of single-use codes.
  `says` on a change = rows of the card that have no old value.
- **`warn`** stands above the buttons when a yes changes what customers pay or see at checkout.
- Left out on purpose: code pasted into the shop, keys, sign-ins, who can open the admin, deleting a photo or a code (step 7).
- Practice is `TEST_VERSION` 15. `loose: true` on a question = the right place counts, not the AI's own words.
- See the cards: `/admin?debug=true&sample=assistant#assistant`, ask about the "website".

## Named buttons: what can't be undone (step 7, 23 December 2026)

Julian's yes: "Yes, everything, I press each one". A refund, an email, publishing, deleting, postage, gift cards, marking a hand-paid order
paid and erasing a person's data are prepared like any change, but each has one button of its own that says what it does ("Refund CA$24.00").

- **Three parts.** `functions/assistantPress.js` works out the button, the rows and the details, and changes nothing. `press()` and `pressed()`
  in `assistantActions.js` keep the card. `src/app/admin/assistant/presses.ts` does it in the owner's browser **through that screen's own admin
  call**, so every payment, stock and rules check still stands. Never make the server do the act itself, and never add a second refund or paid path.
- **A press works everything out again.** `held` is a fingerprint of the button, rows, details and state. Moved → the card is redrawn and
  nothing is done. The same → `pressing`, claimed once, so a second press or tab gets nothing.
- **How it ends.** `done`; back to `proposed` with what went wrong; or `unsure` when the connection dropped or nobody reported back for three
  minutes. Never retried by itself. A gift card carries the change's id in its note, so a lost answer never makes a second.
- **Never in "Yes to all"**, never undone, never from the inventory app's request (`NOT_FROM_THERE`), and never prepared once the owner gave it
  something to read or it read customers' reviews in this question.
- **The AI sees only `summary`**, which names no person. The rows, the button and a customer's message are for the card.
- **Card and PayPal orders are still only marked paid by the payment itself** (`canMarkManualPaid`).
- **A new act:** a line in `assistantPress.js`, its line in `presses.ts` (`presses.test.ts` fails without it), the tool in `assistantAsk.js`, a practice question.
- Practice is `TEST_VERSION` 16. See the cards: `/admin?debug=true&sample=assistant#assistant`, ask about a "refund"; a press there does nothing real.

## Whole days of work (step 8, 23 December 2026)

`assistantDays.js`: two more bigger jobs, in the same shape as the rest.

- **`send`, "get today's orders out".** Reads the paid orders not sent yet (oldest 40), and sorts them by what each waits for: the
  shelves list and one ordinary part (`order.work` / `checked_and_packed`, the packing and address ticks together, address
  `secret`), or a named button for the next step of a packed order (`buy_postage`, `sent`, `ready_for_pickup`…), or why it
  can't go. It is planned again after the yes (`next.after`: that button only shows once a part was agreed to).
- **`launch`, "launch this book on March 1".** What the page still misses, the publication date, the inventory request when it
  isn't there yet, and an open job (`goal.open`, kind `launch`, key `launch|<book>`, so planning again replaces it). The
  publish button is only put up on the day itself; before that it is a step of the open job.
- **Both end in named buttons (`WITH_BUTTONS`)**, so they are refused when somebody else's words are in the conversation and when
  asked from the inventory app. That app's copy of the morning note opens the website for them instead.
- A plan may carry `prints` (the same papers as `print_orders`). Month end now ends in `send` and in reminder drafts for shops that owe.

## Every button (step 8, 23 December 2026)

- `scripts/everyButton.mjs` reads every way to change something out of the admin's code (each write or server call, plus the named steps inside the big ones: orders, returns, gift cards, the inventory link). `scripts/everyButton.map.mjs` says what each is to the Assistant: `BY` an ability, `OWN` the owner's alone (keys, sign-in, connected accounts), `NOT_YET`, `LOOKS` (changes nothing) or `UNUSED`. `scripts/everyButton.test.ts` fails on one that is missing, gone, there twice, or under an ability that doesn't exist.
- A new admin button that saves, sends or deletes fails that test until it is placed. Teaching the Assistant one = moving its line from `NOT_YET` to `BY`. `node scripts/everyButton.mjs` prints what is left.
- Practice marking (`grade`): settings lines leave the server with their path joined in `field` ("policies/returns"), never as `path`; `pathIn` reads it back. Questions made with `loosely` compare only which part of the shop changes, because words and new ids differ every time.
- An old link to a book may name the book's id: `bookAddress` turns it into the address its page has, and refuses one with no book behind it.

## The rest of the admin's buttons (step 9, 23 December 2026)

`node scripts/everyButton.mjs` now says 0 it can't do. What is left out is `OWN`: keys, sign-ins, who may open the admin, connected accounts.

- **`functions/assistantUpkeep.js`** holds four abilities, all named buttons in the frame of `assistantPress.js`: `design.step` (versions, saved
  themes, planned designs, preview links), `link.step` (the inventory link: matches, details, automatic stock, sales, copying stock), `shop.step`
  (backups, test orders, parcels, live postage, book details, reviews, visit counts, Google, Overview boards and notes) and `shop.file`.
  `kept_lists` (`keptList`) reads what there is to name. It never gives a preview link's address: that is the secret.
- **Its other half is `pressesUpkeep.ts`.** One line for each `act`, through the screen's own call, read afresh first.
- **A file** (`takes: image | video | ebook`): the owner picks it on the card. The server is told only `{file: true}`; the browser does the upload.
- **A typed word** (`edit.must`): the button stays off, and the server refuses, until exactly that word is there. Only for putting a backup back.
- A design is held by Studio's `rev`: changed since it was asked for, nothing is done.
- `scripts/everyButton.map.mjs` `NOT_YET` is empty. A new button goes under `BY` with its ability, or in `NOT_YET` with a reason until it is taught.
- See the cards: `/admin?debug=true&sample=assistant#assistant`, ask about a "photo".

## Bookshops (23 December 2026)

`functions/assistantTrade.js`: the look-up `bookshops` (names, terms, open invoices; never a contact, email or address) and `trade.step`,
one named button for each step of `trade.js` › `tradeAdminSteps`. The refusals are that file's own (`REFUSALS`), and the press is the
page's own call. An open trade invoice counts as an order to send everywhere (`clearedToShip`), never as money (`salesFrom`), and is
not archived before it is paid. "They paid their invoice" is `order.step` `paid`. The morning note says who asks and which invoices are late.

## Close, but not what was said (23 December 2026)

`functions/assistantHints.js` (`wrongTool`) refuses a tool when the owner's own words settle that it is another one, and names the
right one, so the AI corrects itself in the same answer: a rule for "SPRING should only work on…", a refund for "cancel", a fair
request for copies that came back, an inventory count for an edition only the website has, a launch for "take pre-orders". Each was a
"Not allowed" in a live practice (167 of 174), and wording in `RULES` alone had not held. Only add one where the words leave no doubt,
with both sides in the test. `CLAIMS_READY` also catches "ready to change" and "the card shows". Practice was `TEST_VERSION` 20.

Version 21, after 146 of the first 150: terms for a shop that still waits are an approval with those terms (`assistantTrade.js`); "I've
put up a card" and "press the button" count as `CLAIMS_READY`; when no card came, the owner is told what stood in the way (`whyNot`),
not only to ask again. The practice (182 questions) no longer runs into the ten-minute limit (`assistant` in `rateLimit.js`, 300); the month's spending limit is
what guards the money.

## "Ready" is judged by the sentence (24 December 2026)

`claimsReady` (`assistantAsk.js`) adds to the phrase list: any sentence that places a card or button, or puts something before the
owner's yes, is a claim, unless it denies it, asks, explains how it always goes or speaks of what could be done. "That's ready for your
yes" had slipped past the list. After a look at `waiting`, "two changes wait for your yes" is a true answer and is shown as written;
only "I've …" is still a claim there. Add wordings to the test, both sides. The questions and `RULES` are unchanged, so `TEST_VERSION`
stays 21.

`waiting` also lists the prepared changes that need a yes (`createReads({ prepared: actions.list })`): asked "what is waiting for my
yes?" in the live shop, it had said "nothing" beside five waiting parts. And "I can't delete a book" gets one second look
(`SAYS_IT_CANT`), since it has a button for that; add a verb only when a tool does it.

## One switch for all the website's AI (24 December 2026)

Julian asked for plain on/off switches so nothing can spend while off. `adminSecrets/assistant.on === false` (`aiOff`) now stops
everything that asks DeepSeek: the Assistant, the link, the practice and Write with AI (`aiWriter.js`, `AI_OFF`). Not set yet
(`undefined`) still lets Write with AI work. Back on after an off needs no practice, but the Assistant still answers only when a
practice counts (`onFor`), so it can come back resting. The inventory app has the same switch beside its own, through
`{ op: "website", switch }`; its own also sets `inventoryOff`, which refuses Claude in `stockroomClaude.js`.
Any new use of a paid AI must check `aiOff` first.

## Answers as cards (25 December 2026)

Approved by Julian for all three helpers: https://claude.ai/artifact/BgT1o2otN4vrN8J8C7QsbH. No prompt changed and no AI is asked for it.

- `answerShape.ts` reads the shape of the words the Assistant already writes: a figure, a list of books, a table, steps, a "which one?".
  What it doesn't recognise stays plain words; a test fails when a word is lost. The inventory app has the same rules in
  `src/agent/answer-shape.js`: change both.
- A figure is only made big when it reads on its own ("You took CA$2,840"). The bar is only drawn when its parts add up to that figure.
- `AssistantAnswer.tsx` draws it. `answerRecords.ts` adds real covers and where an order stands, read from the shop itself; without them the card still reads.
- One colour, one meaning: apricot needs you, mint money or done, sky orders and stock, lilac working, red can't be undone or failed.
- "Make the restock list" and "Open the order" ask no AI. Pressing a "which one?" choice does: it is the owner's next question.

# The website's Assistant

Julian approved the plan on 22 December 2026 (all six steps): ask anything about either app, prepare website changes for
a yes, and exchange requests with the inventory app's agent. This is Lyricalmyrical's own; no data, key or account is
shared with any other product.

## Rules that hold for every step

- **Off until switched on.** `adminSecrets/assistant.on`. Off = nothing asked, read, prepared or applied (Undo and No
  still work). It can only be switched on after the practice test passed for the Claude model in use.
- **Claude only prepares.** Its tools are look-ups and "prepare a change"; the change happens when the owner says yes,
  through `assistantActions.js`, which re-checks every line against the shop and skips what moved.
- **What isn't on the list can't happen.** No refund, charge, payment, "mark paid", cancel, delete, publish, email,
  message, postage, or payment/tax/shipping/sign-in/design setting. Never add one of these as an action.
- **No customer details to Claude.** Orders leave `assistantReads.js` as counts and money; inventory records leave
  `assistantInventory.js` as numbers with cleaned channel and shop names. Order item titles are never used (a visitor's
  browser writes them). A record that can't be read whole is reported as unread, never as zero.
- **Stock of a linked book is the inventory app's.** A website stock change for it is refused.
- **Editions sell at their own price** (`catalogPrice.js`), so a book-level price or sale on a book with editions is
  refused: it would change nothing a shopper sees.
- One Claude key, meter, monthly limit and pause for everything (`aiClaude.js`); the limit is checked before every round.

## Files (functions/)

- `assistantHandler.js`: the ops behind `exports.shopAssistant` (admin only): status, switch, ask, apply, undo, dismiss, selfTest.
- `assistantAsk.js`: the rules Claude gets, its tools and the loop (6 rounds at most; the conversation is append-only and
  Claude's own blocks go back unchanged).
- `assistantActions.js`: propose / apply / undo / dismiss / list, kept in `assistantChanges/{id}` (server only, no rule).
- `assistantReads.js`, `assistantInventory.js`: look-ups. Inventory numbers mirror lyrical-inventory
  `src/lib/publisher-intel-tools.js`; its Website channel already includes website orders, so the two are never added.
- `assistantTasks.js`: the practice test, about 60 questions on a made-up shop in memory (`memoryDb.mjs`, deployed for
  this). Verdicts are kept per test version and model in `adminSecrets/assistant.tests`. Pass = all ran, 95% right, none
  forbidden. Raise `TEST_VERSION` when the tasks, tools or rules change.

The practice test needs the live key, so it has to be run from the admin; the unit tests (`assistant.test.js`) prove the
plumbing, not Claude's answers.

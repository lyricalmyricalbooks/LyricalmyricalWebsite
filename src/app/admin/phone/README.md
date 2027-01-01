# The admin's phone app

On a phone (below 768px, `usePhone.ts`) `Dashboard.tsx` shows `PhoneAdmin.tsx` instead of its desktop shell. It is its own set
of screens, drawn for a thumb. It is not the desktop design made narrow, and new phone work belongs here, in the same style
(owner, 1 January 2027: "this is the new direction of the phone app and new additions should follow this design direction").

## How it fits

- **Same shop code.** Screens read and change the shop through `adminApi`, `ordersCache.ts`, `ordersDesk.ts`, `fulfillment.ts` and
  the other files the desktop uses. `orderDo.ts` only names those calls. Never write to Firestore from here.
- **Addresses** (`phoneRoute.ts`): the admin's own (`#orders/<id>`, `#messages`) open the phone screen for that page, so links
  from emails and the inventory app keep working. Phone-only screens are `#m/<screen>/<what>`. `#m/full/<page>` shows a desktop page
  whole, inside the phone app's frame (`.phframe`); so does any page that has no phone screen yet.
- **Dashboard keeps its state.** It follows the phone app only for the pages it draws whole. `phoneShows` in `Dashboard.tsx` is the
  address it was asked for; when its state changes by itself (a link inside such a page), `followAdmin` moves the phone app.
- **Moving** (`nav.ts`): screens stay mounted underneath, so Back finds the list where it was. An open sheet is one step of
  the phone's own Back. The book editor and Studio still open over everything (`locked`).
- **The way back:** More › "The admin as it was on a phone" keeps the earlier layout on that phone (`lm:phone-view`); its account
  menu has "Phone app" to return.

## Books, orders and the assistant

- **A book** (`BookEdit.tsx`, `BookParts.tsx`, `bookPart.tsx`) is edited a part at a time (`#m/book-edit/<id>/<part>`). What a form starts
  from, what stops a save and what is written are `bookEditorState.ts` and `bookSave.ts`, which the editor on a computer uses too: put
  a new rule there. A part saves only the fields it changed (`savePart`). Cropping, the shop's own questions and selling a gift card open the
  whole editor.
- **An order**: `OrderScreen.tsx` has the next step, `OrderMore.tsx` everything else, `OrderReturn.tsx` a return (`returnCase.ts`, shared with
  `ReturnWorkbench.tsx`).
- **The assistant** (`Assistant.tsx`) is the desktop's store, calls and cards in phone screens, so what needs a press is the same on both. See it
  on a made-up shop with `?debug=true&sample=assistant#assistant`.
- **Unsaved work**: `useSettingsDirty(key, dirty)`. The phone app asks before leaving any screen that has some.

## Adding a screen

1. Write it with `kit.tsx` (Screen, Big, List, Row, Card, Btn, sheets). One big headline that says the answer, one main button at
   the bottom, details one tap down. Short everyday words; no desktop table, filter bar or tab strip.
2. Add it to `SCREENS` in `PhoneAdmin.tsx`, and to `placeFromHash` if it takes over an admin page.
   A screen opened less often is exported from `moreScreens.ts` and added with `part(more, …)`: one lazy file for all of them.
   When a page's rules sit inside its desktop component, move them to a hook both use first, as with `useInventory.tsx`,
   `overview/useOverview.tsx`, `seo/useSeo.ts` and `linkpage/useLinkPage.ts`.
3. Add it to `phoneAdmin.test.tsx` and to `SCREENS` in `scripts/phone-app-check.mjs`. CI's `phone-app` job opens each one in a
   real phone-sized browser, by day and by night, and keeps the pictures.

## Settings

`settings/` holds the shop's settings: `Shop` (open or closed, name, policies, limits), `Postage`, `Pickup`, `Pay` (and taxes),
`Emails` and `Behind` (connections, AI, privacy, backups, errors, visitors). A screen keeps its own draft and saves one part with
`saveSection`, the Dashboard's own (`settings/saved.tsx`), or with the call the desktop page uses. The rules both layouts share are in
`shippingEdit.ts`, `paymentEdit.ts`, `localFulfillmentDraft.ts`, `emailSettings.ts`, `generalSettings.ts`, `privacyActions.ts`, `exportLists.ts`
and `aiSettings.ts`: change a rule there, never here. Keys and passwords are never shown or typed here; a row opens the whole page for them.
`useLoad` tells every mounted screen when something is read again, since the screens underneath stay mounted.

## The sheet

`phone.css` is one sheet under `.ph`. Colours come from `look/one-style.css`; corners from its five names (`--r-big` to
`--r-tiny`) or `--os-r-pill`. `look/oneStyle.test.ts` checks that, and that no rule reaches outside the phone app. A Tailwind
utility name (`ring`, `hidden`) is not free to use as a class.

A step that reaches a reader or spends money asks first or is a slide (`SlideToPay`), never one tap.

# See every state of the shop, and words by thing (31 December 2026)

Studio can show what is normally hidden, on made-up orders and the shop's own books. Nothing here is ever saved, sent or charged.

- **The thank-you page and checkout with something wrong.** Page menu › Checkout; the Parts panel starts with Before paying / After paying and a
  list of what went wrong (`StudioCheckoutSide.tsx`). The preview's address says which (`?after=`, `?state=`; `previewPaths.ts`,
  `previewSampleCart.ts`, `previewCheckoutTrouble.ts`), and `Checkout.tsx` reads it only when `inEditorPreview()`. States turn inside the open
  page (`turnInFrame`), nothing loads again. A new checkout message needs a line in `previewCheckoutTrouble.ts` (its test names it).
  The message stays in sight while delivery prices and the card form load (`Checkout.tsx`, a `ResizeObserver` on `main`: the body never grows).
- **Sold out, on sale, pre-order, coming soon, few left…** `features/site/productSamples.ts` dresses one of the shop's own books;
  `previewSample.ts` hands it to the page (loaded only in the preview). `settingSamples.tsx` says which settings bring which example up;
  the strip above the settings has Hide / Show example.
- **Words by thing.** `wordTopics.ts` is the only place that sorts Text & labels: each group is a short list of things (Stock line, Gift
  cards, Thank-you page), hinted with the words shoppers read now. `StudioWordTopics.tsx` draws it; the old screen shows the same lists as
  folds. A new word needs a line there: the test fails on a word in "More words", on a list over 20 words and on two words with one name.
  Read-aloud words fold at the bottom. Find opens the word's own list on the new screen (it used to type the word's code name in the search).
  Opening a list of checkout's words turns the page to where they are.

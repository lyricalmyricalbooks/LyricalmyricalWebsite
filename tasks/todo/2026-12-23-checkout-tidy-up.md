# Checkout tidy-up and thank-you page

**Asked for:** "help improve my checkout ... it is a stripe checkout payment box that is being used, it just needs a small redesign, i like the addition of the google logo with sign in with google, i also like the thank you page afterwards"
**Done means:** the live checkout, Stripe box and thank-you page look like the approved drawing, with payment behaviour unchanged.

## Before starting

- [x] Reviewed `AGENTS.md` and `tasks/lessons.md` (relevant lesson: a saved design value that conflicts with an approved drawing gets a new key)
- [x] Read the area guides: storefront, Studio

## Plan

- [x] 1. Stripe box: fields, tabs and wallet buttons on a dark page
- [x] 2. Form: Google mark, "or", rows, extras behind links; order box and Pay line
- [x] 3. Thank-you page in its own display-only file
- [x] 4. Studio controls, words, baselines and the Assistant's list

## Verification

- [x] Tests, typecheck, lint, build
- [x] Studio control audit for the Checkout page controls
- [x] Screenshots: checkout at three widths; thank-you page paid, confirming, manual, pickup and not loaded, phone and desktop
- [x] New Stripe look tried against the real Stripe form; no payment made

## Review

Only the look, words and layout changed: prices, orders, payment calls and the webhook are untouched. No real order was placed.

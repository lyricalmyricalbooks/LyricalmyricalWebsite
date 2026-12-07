# Storefront readiness audit — October 1, 2026 (Toronto)

**Verdict: not ready for live commerce.** The deployed site has payment configuration and navigation failures. Passing local tests does not establish a successful purchase or Shopify-level reliability.

Audited site: https://lyricalmyricalbooks.github.io/LyricalmyricalWebsiteTrial/

## Evidence and scope

- Browser checks against the deployed public site, at desktop and 390 × 844 phone width.
- All 13 unique product/content/policy destinations linked from the storefront were visited: four product routes, five content pages, four policies. Home, wishlist, account, checkout, order tracking, both visible category filters, and missing-route recovery were also checked.
- Local `npm test`: 62 files, 320 tests passed. Local `npm run build`: passed, including sitemap generation. Targeted Vitest order-math run: 20 tests passed across two files.
- These automated results apply to the local branch `codex/category-manager-options`, initially at `71c25b8`, whose checkout differs from production. Unrelated work appeared in the shared checkout during the audit and was preserved.
- GitHub main observed at `1c2ae6a35846829e1d462ca2f6f5f31840ed91e7`; Pages deployment for that commit succeeded: https://github.com/lyricalmyricalbooks/LyricalmyricalWebsiteTrial/actions/runs/36907163162
- No purchase, email delivery, review submission, account creation, payment-setting change, inventory change, or publication change was performed. Browser cart/wishlist test items were removed afterward.

## Launch blockers

### 1. Payment form is configured with a placeholder key

The live checkout reports test mode and repeatedly displays “The card form couldn’t load. Refresh the page or try again.” Stripe iframe metadata identifies the publishable key as `pk_test_placeholder_key`. This is a placeholder, not a usable integration credential. The payment button remains enabled despite the load failure.

Required outcome: configure valid matching test credentials through the proper secure workflow; prove a test payment, failure/retry, cancellation, and verified order confirmation. Configure live mode only after the full test flow passes. This audit cannot confirm server-side secret configuration.

Evidence: `checkout-failure.png`.

### 2. Returning from checkout crashes the entire storefront

Reproduced twice: add product → checkout → wait for card load failure → Return to store. The app displays “Something went wrong” and requires Reload.

Browser console: `IntegrationError: This Element has already been destroyed. Please create a new one.` The stack points to Stripe `destroy()` in the deployed Checkout bundle. Main's `StripeCardForm.tsx` effect cleanup calls `element?.destroy()` without handling an already-destroyed element. This explains the crash boundary; the upstream destruction sequence still needs a regression test.

Required outcome: safe, repeatable Stripe lifecycle cleanup, error recovery, and navigation tests with failed mounts and repeated checkout visits.

Evidence: `checkout-return-crash.png`.

### 3. Product URLs resolve ambiguously

Seven published product cards lead to only four unique URLs. Two distinct cards share `/books/altrove`; three share `/books/sss`. `/books/altrove` resolves to “Altrove (Copy)” even when the shopper clicks the card titled “Altrove.” `/books/sss` resolves to “sss (Copy) (Copy).” Duplicate URLs also appear in the generated sitemap.

Main's product page selects the first book matching ID, slug, or title-derived slug. Duplicate saved slugs therefore make later records inaccessible through their displayed links.

Required outcome: enforce unique published product slugs, repair existing collisions with owner-reviewed product identities, and validate that every card opens the correct product and adds that product to the bag. Do not silently choose which real product to remove.

### 4. Phone header loses essential navigation

At 390px, the header shows the brand and cart but has no replacement menu for category links, search, wishlist, or currency. Main source uses `hidden md:flex` for navigation and `hidden sm:flex` for header utilities. Footer links still give access to some content on the catalog/product pages, but do not replace mobile search or category navigation.

Required outcome: keyboard-accessible phone navigation/search and access to the same commerce controls as desktop, with Studio controls and editable copy preserved.

Evidence: `storefront-phone.png`.

### 5. Published content is still placeholder content

- About: `f`.
- History: `fddddddddddd`.
- Submissions: `ssssssssss`.
- Open Call: `sssssss`.
- Product descriptions include `ffffffff`, `dggggggggg`, or “No description available.” Public products include “test,” “sss,” and copied titles.

Required outcome: owner-approved production catalog and page content, with accurate product identity, descriptions, format, stock, shipping and return expectations. Content was not rewritten or unpublished during this audit.

## Other confirmed gaps

- Unknown general route `/qa-missing-route-20261001` produces an empty body with no recovery link. Missing `/books/...` and `/page/...` routes do provide recovery links.
- Custom/content/policy pages show only a copyright footer. Their footer has no policy, order tracking, or support links; catalog/product pages do have those links. At phone width, custom pages consequently have especially limited navigation.
- Account and order-tracking fields rely on placeholder naming in the inspected accessibility snapshots rather than explicit label associations. A full keyboard/screen-reader audit remains needed.
- Production build warns of large bundles: local main entry about 1.15 MB and admin chunk about 1.18 MB uncompressed. This is a performance concern, not a measured Core Web Vitals failure.

## Page and function checks

| Surface | Observed result |
| --- | --- |
| Home/catalog | Loads and images visibly render; seven cards; placeholder catalog and URL collisions |
| Books filter | Shows one matching Altrove (Copy) card |
| Zines filter | Displays “No publications match these filters”; no crash |
| Four unique product destinations | Load; title/price/stock and Add to Bag present; collision findings above |
| Product Specifications/Reviews | Expand; review form appears; empty submit focuses required name |
| About/History/Submissions/Open Call | Load on desktop/phone; placeholder text |
| Contact | Form renders on desktop/phone; empty submit focuses required name; actual delivery untested |
| Four policy pages | All load with configured text on desktop/phone; legal sufficiency not assessed |
| Search | Matching Altrove results and no-result query both work; duplicate URLs remain |
| Currency | USD selection visibly converts prices; switched back to CAD |
| Wishlist | Add, navigate, reload persistence, remove, empty-state recovery work |
| Account | Passwordless and Google entry controls render; authenticated history/login untested |
| Order tracking | Empty required-field validation and nonexistent order rejection work; real order tracking untested |
| Cart | Add, increase/decrease, calculated subtotal, reload persistence, remove, empty state work |
| Cart stock cap | Stops at nine for the book reporting nine available; increase button disabled |
| Free-shipping banner | Threshold text updates and qualifies at CA$360; actual server quote at threshold untested |
| Checkout | Navigates, required-field validation works; summary shows CA$80 subtotal + CA$11 shipping + CA$4 estimated tax = CA$95 |
| Discount | Nonexistent code rejected; total unchanged; valid-code charging/redemption untested |
| Checkout phone | Fits inspected viewport; payment form still fails |
| Checkout return navigation | Crashes with Stripe destroyed-element error |
| Empty checkout | Shows Nothing Here and Return to Catalog |
| Missing product/page | Recovery links render |
| Unknown general URL | Blank screen |

## Payment/data review limits

The code contains server-side price recalculation and payment-handler stock updates. Those are useful foundations, but static review does not prove deployed payment, inventory, or accounting behavior.

Local/main code still supports reading Stripe secret values from publicly readable `settings` documents. `firestore.rules` allows public settings reads. This establishes a risky storage path, **not evidence that an actual secret is currently stored there**; secret contents were not retrieved. Review/migrate that path before entering credentials and rotate any credentials previously placed in public settings.

Session creation, concurrent last-item purchases, duplicate callbacks, amount/currency reconciliation, valid discount limits, and refund/restock behavior require payment-service tests. Do not certify inventory safety from the browser quantity cap.

## Remaining acceptance gate

After the blockers are corrected, run a controlled end-to-end test with valid test credentials and disposable test orders:

1. Successful and declined card payments, authentication challenge, retry, cancellation, reload, and repeated Pay clicks.
2. Verify server charge equals displayed amount in CAD/USD/EUR, including discounts, shipping, and configured tax treatment.
3. Prove paid status only follows verified provider confirmation; repeat webhook delivery without double stock/revenue/redemption updates.
4. Two simultaneous purchases of the final item; no overselling or silently lost inventory updates.
5. Real order confirmation email, tracking, fulfillment update, refund, and exactly-once restock.
6. Guest and signed-in order privacy, digital-download authorization if ebooks are offered, abandoned-cart recovery and consent behavior.
7. Shipping destinations/unsupported zones, free-shipping thresholds, pickup if enabled, sale prices, variants, and valid discount expiry/usage limits.
8. Phone menu, focus management, screen-reader labels, readable text/contrast, and performance on a slow phone connection.

The site should not be declared commerce-ready until these gates have evidence. No application fixes were deployed as part of this audit.

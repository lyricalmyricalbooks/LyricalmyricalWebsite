Public account, wishlist, tracking, recovery and overlay elements previously had gaps in Studio ownership, and some page-only settings were ignored by their public renderers. This adds searchable region presentation controls and the missing Studio canvases, with matching preview routes and section stacks.

Home/catalog/collection and product styles now resolve the active page's overrides. Optional elements expose visibility, spacing, colors, typography and supported grid/phone settings through the shared storefront styling layer. Local validation reasons, public order statuses and catalog labels use editable Text & labels copy. Required checkout, consent and order-access controls retain their functionality; server totals and webhook payment authority are unchanged.

The page-by-page ownership matrix and verification limits are documented in docs/THEME_EDITOR.md, with AGENTS.md and CLAUDE.md updated.

Validation:
- npm test after rebasing onto latest main: 179 files, 880 tests passed.
- npm run build passed; existing bundle-size warnings remain.
- Local browser fixture rendered the corresponding sections on Home, Catalog, Collection, Product, Wishlist, signed-out Account, Tracking, 404 and empty Cart; collection-specific background applied.
- Code review found and fixed product-only precedence and stacked-layout reviews coverage gaps.

Authenticated customer states, owner Firestore save/publish and live Stripe/payment/fulfillment are not certified by the local fixture. This PR is not a production deployment.

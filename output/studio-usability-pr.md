Studio previously squeezed five tools into a narrow tab strip and exposed long settings lists. This change adds readable workspace navigation with page context, category browsing for theme settings and shopper text, and search that opens the correct category from Find anything or preview click-to-edit.

The page outline searches nested content while preserving original section positions, disables section reorder during filtering, offers expand/collapse and explicit Move up/down actions, and identifies hidden sections. The toolbar keeps Save draft/Publish and core editing controls visible while grouping preview, history, checks and discard into the accessible Riso Theme actions menu. The inspector explains device-specific layout versus shared content.

Validation:
- 170 test files / 829 tests passed; production build and sitemap generation passed.
- Local mocked-browser checks: category browsing, cross-category search, safe filtered outline, heading edits reaching the storefront preview, visibility changes, draft-only save (`publish: false`), Move down and Undo, global Find routing, Theme actions, and 390px phone navigation/inspector/category browsing.
- Live Firebase publishing and deployed Pages behavior have not been exercised. Existing bundle-size warnings remain.

Updates AGENTS.md, CLAUDE.md and the theme-editor roadmap. Checkout/payment logic and persistence APIs are unchanged.


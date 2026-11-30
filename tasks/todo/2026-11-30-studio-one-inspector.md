# Studio step 2: one inspector on the right (concept A)

Julian picked concept A, "Inspector on the right" (https://claude.ai/artifact/V36CE43xHqcnc7ZisoJQf3), on 30 November 2026.
Step 2 of the plan https://claude.ai/artifact/JVjSmSMa5FJ3iR47Z1rLmt.

## Concept, item by item
- [x] Left panel = page structure only (header, sections, footer, pop-ups, Add section, Fit for phones) for Page layout, Theme settings and Text & labels
- [x] Right panel holds every setting: sections, built-in parts, Theme settings categories, a part's style card, search, Text & labels
- [x] Nothing selected → **Whole site** (Colours, Fonts, Buttons, Spacing & width first, then every category and the shop map)
- [x] Inspector head: name first, one quiet line under it (Built in · Header; Section on this page; N settings)
- [x] Tabs then scope chips: All pages / Only <page> / screen size (click cycles Computer → Tablet → Phone)
- [x] Back from a part's settings returns to that part ("Back to <part>")
- [x] Fold either side panel away for more room (buttons at both ends of the preview's status line); opening something unfolds the inspector
- [x] Preview about the same size: page list 20%, inspector 26% (was 24% / 22%); layout key v3 so the new widths apply
- Essentials-first controls (swatches, slider, spacing box, align, All settings) are step 3, as planned

## Verification
- [x] typecheck, lint
- [x] Fixture screenshots 1440 / 1280 / 1100 / 390 (docs/screenshots/studio-inspector/)
- [x] studio e2e: 86 checks in 4 shards; 5 failed under load, 2 were a real ambiguity (two "All pages" buttons, test now scoped to the page list), all 5 pass alone
- [ ] vitest (CI)
- [x] fresh-context review: 3 findings fixed (rail re-click while a section is selected, history Back on phones and stale Back label, remembered fold reopening on load) plus a new e2e check
- [ ] CI green, merge

## Review
The left panel is structure only; every setting lands in one inspector. No control was removed or moved between categories, so the control audit baseline is unchanged. Step 3 (essentials first) builds on `ScopeChips` and the inspector head.

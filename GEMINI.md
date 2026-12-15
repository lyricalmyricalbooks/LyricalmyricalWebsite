---
description: Core engineering guardrails for reproducing issues, verifying interactive UI in a real browser, and shipping cleanly.
---

# Engineering & Verification Guardrails

1. **Reproduce before editing.** When the user reports a bug or attaches a screenshot, identify the exact component/route and reproduce the current failure before changing code. If the screenshot or surface is ambiguous, ask one targeted clarifying question before guessing.
2. **Never treat jsdom as proof for interactive UI.** For any change involving focus, text selection, rich-text editors (Quill / `contentEditable`), popovers, tooltips, drag-and-drop, or sidebar layout, verify the real user flow end-to-end in a real browser (local dev server or Playwright) before claiming it works or deploying.
3. **Preserve editor selection across toolbar clicks.** Any custom toolbar button acting on a `contentEditable` or Quill selection must prevent focus theft (`onMouseDown={(e) => e.preventDefault()}`) and/or cache the last valid selection range on `selection-change`.
4. **Verify round-trip persistence and live rendering.** For Studio / Pages edits, verify the full loop: edit in Studio → save/update state → render on the storefront (`SectionComponents` / `PageView`) → click/interact as a shopper.
5. **Check CI & PR gates before pushing.** Before opening a PR, check `.github/workflows/` for mandatory checks (e.g., `src/app/admin/updates/YYYY-MM-DD-NN-<id>.ts` release notes) so the first push is green.

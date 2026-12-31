---
name: studio-editor-verification
description: >-
  Verification runbook for changes to Studio editors (PageBodyEditor, RichTextEditor,
  QuillEditor, canvasBridge, StudioPickers). Use whenever modifying rich-text toolbars,
  links, formatting, popovers, or Studio sidebar UI.
---

# Studio Editor Verification Runbook

Follow this checklist whenever changing Studio rich-text editors, link tools, or toolbar UI:

1. **Map every affected surface first**:
   - Studio › Pages body: `src/app/admin/studio/PageBodyEditor.tsx`
   - Studio inspector rich text: `src/app/components/RichTextEditor.tsx`
   - Shared Quill wrapper & HTML serializer: `src/app/components/QuillEditor.tsx`, `src/app/components/quillHtml.ts`
   - Inline canvas toolbar: `src/app/admin/studio/canvasBridge.ts`
   - Link fields: `src/app/admin/studio/StudioPickers.tsx`, `src/app/admin/studio/pickers.ts`
   - Storefront renderer: `src/app/components/SectionComponents.tsx` (`PageContentSection`, `RichTextSection`)

2. **Selection & focus invariants**:
   - Every toolbar button that reads the current selection MUST use `onMouseDown={(e) => e.preventDefault()}` AND fall back to a ref updated on `selection-change` so clicking the button never clears the user's highlighted text.
   - Test both cases: (a) text highlighted before clicking the button, and (b) cursor collapsed with no selection.

3. **CSS & narrow-sidebar check**:
   - Verify tooltips (`.ql-tooltip`), colour pickers, and inline panels do not clip or overflow inside Studio's narrow sidebar (`look/parts.css`).
   - Verify every newly added Quill format (`ql-size-*`, `ql-font-*`, `color`, `background`, `code`, `pre`, `sub`, `sup`, checklists) has matching storefront styles in `SectionComponents.tsx`.

4. **Real-browser verification before claiming done**:
   - Run targeted unit tests (`npx vitest run ...`) AND `npm run lint`.
   - Exercise the actual click/select/save/render flow in a real browser (via dev server + browser subagent or Playwright) before telling the user it works or running `/deploy`.

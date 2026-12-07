Studio now puts three editing workflows directly on the storefront canvas:

- Double-click supported rich text for bold, italic, underline, selected-word links, paragraph/heading styles and alignment. Done commits sanitized markup as one Undo step; Cancel/Escape restores the original. Unsupported embeds/styles retain the inspector path, and plain labels remain plain text.
- Select sections/blocks for contextual Edit, Move up/down, Duplicate, Hide, Delete and supported Add block. Actions respect sibling boundaries and local linked placements; legacy section copies retain their block arrays and receive fresh descendant IDs.
- Open Spacing to drag four padding handles or renderer-supported gaps. Changes snap to 4px (Shift = 1px), support keyboard adjustment, and commit once on release. Desktop/tablet/phone scope follows the active preview, with reset and numeric inspector controls. Padding now applies once to the actual content box; custom-page top padding and responsive gaps use the same published rendering path.

The preview stays stable during editing, and Save/Publish remain protected until completion. Documentation and the theme-editor roadmap are updated. Added jsdom development test support; npm and pnpm locks are synchronized.

Validation: 847 tests across 174 files pass; production build passes. Browser checks use an isolated mocked admin fixture and cover selected-word links, italic/alignment, heading cancellation, rich Undo, contextual duplication/movement/hide/delete recovery, snapped drag distance, Escape, save protection, phone overrides preserving desktop, grid/nav gap rendering, custom-page padding, and phone formatting controls. No live production publish was performed. Existing build bundle-size/Firebase-import warnings remain.

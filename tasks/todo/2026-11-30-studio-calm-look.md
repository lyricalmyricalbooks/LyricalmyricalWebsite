# Studio step 1 of 4: calm look and a top bar that fits (30 Nov 2026)

Plan: https://claude.ai/artifact/JVjSmSMa5FJ3iR47Z1rLmt (Julian picked "All four steps").

- [x] Studio takes `rp-calm`; calm component rules (buttons, inputs, cards, labels) list `.rp.rp-calm.studio-editor`
- [x] Studio's own pieces restyled in `studio.css` › Calm v4 for Studio (1px soft lines, 8–14px corners, no offset shadows, no tinted red boxes, sentence-case labels)
- [x] Legacy `.admin-light` / `.admin-reso` !important rules no longer square fields, paint the canvas slate or set Anton headings inside Studio (light and night)
- [x] Help: the four-line "How Studio works" card opens only from Theme actions › Show Studio tips; one-line tip on Page layout; no description under panel titles or band headings
- [x] Top bar on one row from 1024px; Find and View website go icon-only below 1440 (names kept as aria-labels); Browse/Edit short labels; Publish uses the accent
- [x] Verify: vitest (4,344), typecheck, lint; screenshots 1280 / 1440 / night (`docs/screenshots/studio-calm/`)
- [ ] CI Studio browser checks and control check

## Review
No setting, saving or preview behaviour changed: only classes, CSS and help wording. Field labels like
"Newsletter button · Padding top" and the empty right panel are steps 2 and 3.

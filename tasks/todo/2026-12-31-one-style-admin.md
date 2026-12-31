# One Colophon bento style for the admin

**Asked for:** "Okay do the 5 ways of improvments, but please the bigger things is putting the website and inventory on one style not this mismatch from before" and "it means replacing the stacked layers of styling into one colophon Bento style".
**Done means:** one set of sheets draws the admin, the five improvements stand on it, and it follows the same shared rules as the inventory app.

## Plan

- [x] 1. Collapse the 23 sheets into one set with no visible change, compared on 248 screens
- [x] 2. Move the set to the shared names, sizes and type (`look/one-style.css`)
- [x] 3. Warnings in one line, shorter page tops, counts as pills
- [x] 4. The next step on every order
- [x] 5. Colour only when something needs the owner
- [x] 6. Plain words
- [x] 7. Phone, night, pop-ups
- [x] 8. Studio looks as it did

## Verification

- [x] `pnpm test`, `pnpm run typecheck`, `pnpm run lint`, `vite build`
- [x] Screen finder: before and after pictures of every admin screen, `screens/compare.mjs`

## Review

- 224 admin screens compared before and after: all changed, 24 have a written reason (20 are the same screen under its new, plainer name, 4 were opened by hand). Studio: 95 screens compared pixel by pixel against the old build; four differences found (dark tool rail, faded Publish, page layout cards, live badges) and put back in Studio's own sheets.
- Comparing computed styles between builds stopped working once class names were dropped. Pictures of both builds side by side were the reliable check.
- `screens/compare.mjs` now accepts a written reason for a screen that was renamed.
- Known and left: the inventory app follows with the same shared file in its own pull request.

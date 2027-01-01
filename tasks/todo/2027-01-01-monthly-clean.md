# Monthly clean, January 2027

**Asked for:** the monthly maintenance routine: health numbers, a tooling check, one small cleanup pull request, a report.
**Done means:** the cleanup is merged with every check green, and the report issue is open.

## Plan

- [x] 1. Health numbers, CI history, backlog, tooling and docs check
- [x] 2. The Assistant's order code takes the time it is given instead of the real clock (#1066: tests would fail from 1 February)
- [x] 3. The Node.js deadline warning uses the real date in the year-ahead run too
- [x] 4. Unused `date-fns` dependency out; `backup:rehearse` on the same firebase-tools as CI
- [x] 5. Guides and `FIREBASE_HOSTING.md` match the routes and files

## Verification

- [x] `pnpm test` (two halves), typecheck, lint, `npx vite build`
- [x] Year-ahead run; the Assistant's tests also at 2 Feb and 2 Mar 2027
- [x] `test:studio`, both halves: 163 checks

## Review

No behaviour change: in production the time passed in is the real time. The year-ahead run first failed on the Node.js
deadline check (Node 24 is deprecated 30 April 2028, so the "120 days before" warning came 16 months early). Re-run alone
after the fix it passes, and it still fails when the deadline is moved within 120 days. Left out on purpose:
`actions/cache@v4` in `.github/actions/chromium` (its fix is a major version), and the unused `ui/` building blocks.

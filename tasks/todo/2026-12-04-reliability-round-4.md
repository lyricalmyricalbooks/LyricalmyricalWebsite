# Reliability round 4: backups you can actually come back from

**Asked for:** "okay do all 7 rounds" (Julian, 4 Dec 2026) of `/mnt/project-files/reliability/shop-reliability-plan-2026-12-04.md`. Outside copy destination: the inventory app's Google project (Julian's choice).
**Done means:** backups go back a year, a copy (with photos and digital books) lives outside the shop's project, and a rehearsal proves a backup restores.

## Before starting

- [x] Reviewed `tasks/lessons.md` (admin copy short; verify visible changes with run-lyricalmyrical)
- [x] Read `functions/CLAUDE.md`, `src/app/admin/CLAUDE.md`, docs/agent-notes/functions.md › backups

## Plan

- [x] 1. Pruning keeps 14 days + first backup of each month for 12 months (`sweepLimits.backupFoldersToPrune`, tested)
- [x] 2. Outside copy module `functions/backupOutside.js`: day's JSON copy + incremental file mirror (MD5), 90-day grace for deleted files, own pruning; one config value `OUTSIDE_BACKUP`
- [x] 3. Wire into `runFirestoreBackup` (nightly only, after a good copy, never fails the backup; recorded as `outside`)
- [x] 4. Admin: Backups & export shows the outside copy + grant steps; `backupAlert` warns when it fails
- [x] 5. Restore rehearsal `scripts/backup-rehearsal.mjs` (emulator), `npm run backup:rehearse`, CI step in `firestore-rules`
- [x] 6. Notes in docs/agent-notes/functions.md, release note

## Verification

- [x] Tests: new `functions/backupOutside.test.js`, `backupStatus.test.ts` additions; full `pnpm test`
- [x] Typecheck and lint
- [x] Rehearsal run in the Firestore emulator: 94 documents backed up, wiped, restored and compared field by field
- [x] `functions/index.js` loads
- [x] Screenshots of Backups & export (desktop, phone, night)

## Review

See the PR. Left for Julian: grant the shop's service account Storage Object Admin on the inventory project's bucket
(steps shown in Backups & export). Off-site copy can't be proven from here until that grant exists; the 403 path is tested.

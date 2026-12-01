# Monthly maintenance 2026-12

- [x] Health numbers (tests, typecheck, bundle, src size, CI 30-day rates, backlog)
- [x] Tooling check (Node, firebase-tools, Actions deprecation warnings, keep-alive)
- [x] Docs drift check (CLAUDE.md, FIREBASE_HOSTING.md, THEME_EDITOR.md, INVENTORY_LINK.md)
- [x] Cleanup: fix clear factual drift in CLAUDE.md and docs
- [x] CI dependency-audit red on react-router 8.5.0 (two high advisories): patch bump to 8.5.1 (#937 had a broken lockfile)
- [x] Functions `npm audit`: critical cross-spawn advisory (GHSA-ghv9-86vm-4v8m) via google-gax > rimraf > glob; lockfile-only bump 7.0.6 -> 7.1.2 (`npm audit fix`), functions load + 965 functions tests green
- [x] Verify: pnpm test, typecheck, vite build (docs-only change; Studio suites run in CI)
- [ ] PR, merge when green; monthly report issue

## Review
Docs-only change: CLAUDE.md (README note, ArtistPage instead of removed CollectionPage, full route list, protobufjs pin),
FIREBASE_HOSTING.md (cutover done), THEME_EDITOR.md (removed schedulePublish / BlocksEditor / applyThemePreset names
replaced with what the code uses). Actions major bumps for the Node 20 deprecation left for a separate PR (majors).

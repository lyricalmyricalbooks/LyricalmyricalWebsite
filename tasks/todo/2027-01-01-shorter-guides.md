# Shorter, current guides for the AI helpers

Asked by the owner on 1 January 2027: "Alright update and modernize the claude.md files".

- [x] Read Anthropic's current advice on guide files
- [x] Compare every guide with the code: commands, file names, checks, deploy steps
- [x] Rewrite the root guide and trim the area guides, keeping every rule
- [x] Move removed background word for word into `docs/agent-notes/`
- [x] Lower the size limits in `scripts/claudeGuides.test.ts`
- [x] Run the tests, type check and lint

## Review

The root guide went from 15.6 to 9.4 thousand characters. No shop or admin code changed. The old lists of feature-note headings are replaced by the command that lists them, so they can't go out of date.

# CLAUDE.md

@AGENTS.md

## Claude Code notes

- **Area guides:** Claude Code automatically loads `**/CLAUDE.md` when you work in that directory. Keep standing area rules in those files and dated feature notes in `docs/agent-notes/`.
- **Session hook:** Remote Claude Code web sessions run `.claude/hooks/session-start.sh` to install workspace and `functions/` dependencies.
- **Local skills:** `.claude/skills/` holds repo skills including `/run-lyricalmyrical` (storefront/admin verification driver), `/grill-me`, and `grilling`.

# GEMINI.md

@AGENTS.md

## Gemini / Antigravity notes

- **Area guides are NOT auto-loaded:** Unlike Claude Code, Gemini/Antigravity does not automatically load nested `**/CLAUDE.md` files when you touch files in a directory. Before editing `functions/`, `src/app/admin/`, `src/app/admin/studio/`, `src/app/features/site/`, `src/shared/`, or `.github/`, explicitly read the matching `CLAUDE.md` listed in `AGENTS.md` › *Where the rest lives*.
- **Subagents & skills:** Use native subagents (`invoke_subagent` / `research`) to keep the main context window clean, and use workspace skills in `.agent/skills/` (including `studio-editor-verification`, `grill-me`, and `grilling`).

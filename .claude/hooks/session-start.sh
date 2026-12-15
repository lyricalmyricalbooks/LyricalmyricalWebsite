#!/bin/bash
# Installs deps in Claude Code on the web so `pnpm test` / `pnpm run build` work.
set -euo pipefail
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR"
if ! command -v pnpm >/dev/null 2>&1; then
  corepack enable pnpm 2>/dev/null || npm install -g pnpm
fi
pnpm install --frozen-lockfile
npm --prefix functions ci

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The root AGENTS.md is read by every session, so it stays a short index; each area's notes live in the CLAUDE.md
// next to its code (loaded automatically by Claude Code, explicitly by other agents). New notes go in the area guide, not the root.
const root = join(__dirname, '..');
const guide = readFileSync(join(root, 'AGENTS.md'), 'utf8');
const index = guide.slice(guide.indexOf('## Where the rest lives'), guide.indexOf('## Commands'));

describe('agent guides', () => {
  it('keeps the canonical root AGENTS.md under its size budget', () => {
    expect(guide.length, 'Move area notes into that folder\'s CLAUDE.md').toBeLessThan(20_000);
  });
  it('keeps CLAUDE.md and GEMINI.md as thin wrappers referencing AGENTS.md', () => {
    for (const file of ['CLAUDE.md', 'GEMINI.md']) {
      const fullPath = join(root, file);
      expect(existsSync(fullPath), `${file} must exist`).toBe(true);
      const body = readFileSync(fullPath, 'utf8');
      expect(body.length, `${file} should stay a thin wrapper`).toBeLessThan(3_000);
      expect(body, `${file} must import/reference @AGENTS.md`).toContain('@AGENTS.md');
    }
  });
  it('keeps every area guide short (feature detail goes in docs/agent-notes/)', () => {
    // An area guide is loaded in full whenever work happens in its folder, so it holds standing rules only.
    for (const [, path] of index.matchAll(/^- \*\*`([^`]+CLAUDE\.md)`\*\*/gm)) {
      expect(readFileSync(join(root, path), 'utf8').length, `${path}: move feature detail to docs/agent-notes/`)
        .toBeLessThan(32_000);
    }
  });
  it('lists only area guides that exist, and every one that does', () => {
    const listed = [...index.matchAll(/^- \*\*`([^`]+CLAUDE\.md)`\*\*/gm)].map(m => m[1]);
    expect(listed.length).toBeGreaterThan(0);
    for (const path of listed) expect(existsSync(join(root, path)), path).toBe(true);
    for (const path of ['functions/CLAUDE.md', 'src/app/admin/CLAUDE.md', 'src/app/admin/studio/CLAUDE.md',
      'src/app/features/site/CLAUDE.md', 'src/shared/CLAUDE.md', '.github/CLAUDE.md']) expect(listed).toContain(path);
  });
  it('points at guides that exist from the cross-cutting rules', () => {
    for (const [, path] of index.matchAll(/`((?:\.github|functions|src)\/[^`]*CLAUDE\.md)`/g)) {
      expect(existsSync(join(root, path)), path).toBe(true);
    }
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The root CLAUDE.md is read by every session, so it stays a short index; each area's notes live in the CLAUDE.md
// next to its code (loaded automatically by Claude Code, explicitly by other agents). New notes go in the area guide, not the root.
const root = join(__dirname, '..');
const guide = readFileSync(join(root, 'CLAUDE.md'), 'utf8');
const index = guide.slice(guide.indexOf('## Where the rest lives'), guide.indexOf('## Commands'));

describe('agent guides', () => {
  it('keeps the root CLAUDE.md under its size budget', () => {
    expect(guide.length, 'Move area notes into that folder\'s CLAUDE.md').toBeLessThan(12_000);
  });
  it('keeps one full guide: GEMINI.md only loads CLAUDE.md, and AGENTS.md stays gone (owner, 25 December 2026)', () => {
    const gemini = readFileSync(join(root, 'GEMINI.md'), 'utf8');
    expect(gemini.length, 'Put rules in CLAUDE.md').toBeLessThan(3_000);
    expect(gemini).toContain('@CLAUDE.md');
    expect(gemini, 'Antigravity only loads the labelled form').toContain('@[CLAUDE.md](CLAUDE.md)');
    expect(existsSync(join(root, 'AGENTS.md')), 'Put rules in CLAUDE.md').toBe(false);
  });
  it('reaches Codex too, and asks every AI tool for a pull request after each change (owner, 1 January 2027)', () => {
    expect(readFileSync(join(root, '.codex/config.toml'), 'utf8')).toContain('project_doc_fallback_filenames = ["CLAUDE.md"]');
    expect(guide).toContain('Every finished change gets a pull request, without being asked');
  });
  it('keeps every area guide short (feature detail goes in docs/agent-notes/)', () => {
    // An area guide is loaded in full whenever work happens in its folder, so it holds standing rules only.
    for (const [, path] of index.matchAll(/^- \*\*`([^`]+CLAUDE\.md)`\*\*/gm)) {
      expect(readFileSync(join(root, path), 'utf8').length, `${path}: move feature detail to docs/agent-notes/`)
        .toBeLessThan(12_000);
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

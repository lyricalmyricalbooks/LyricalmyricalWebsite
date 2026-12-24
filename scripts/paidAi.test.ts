import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Nothing may start spending on AI by accident (24 December 2026: tests that started by themselves ran up the Google
// bill). Made for a mistake, not for someone set on getting round it: the lists below are in this same repository, so
// adding to one needs the owner's yes (AGENTS.md).
const root = join(__dirname, '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');

/** A paid AI's address, or its package being loaded. */
const PAID_AI = new RegExp([
  String.raw`aiplatform\.googleapis`, String.raw`generativelanguage\.googleapis`, String.raw`openrouter\.ai/api`,
  String.raw`api\.(openai|anthropic|deepseek|mistral|groq|perplexity|together|x)\.(com|ai|xyz)`,
  String.raw`(from|import|require\(|import\()\s*["'](@anthropic-ai/|@google/gen|@google-cloud/(aiplatform|vertexai)|@ai-sdk/|openai["'])`,
].join('|'));

/** Every file that can reach one, and what stops it spending without end. */
const MAY_REACH = {
  'functions/aiClaude.js': "the owner's monthly dollar limit, on credits paid ahead",
  'functions/aiDeepseek.js': "the owner's monthly dollar limit, checked before each call",
};

/** The files that use those two. A new one is a new way to spend. */
const MAY_ASK = [
  'functions/adminReports.js', 'functions/aiWriter.js', 'functions/assistantHandler.js', 'functions/assistantPractice.js',
  'functions/index.js', 'functions/stockroomClaude.js',
];

const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean);
const code = files.filter((f) => /\.([cm]?[jt]sx?|py|sh|html|ya?ml)$/.test(f) && !/\.test\.[cm]?[jt]sx?$|(^|\/)tests?\//.test(f));
/** What in a GitHub job or a command would let it spend on AI. */
const paidIn = (text: string) => text.match(new RegExp(`${PAID_AI.source}|\\b\\w*(GEMINI|OPENROUTER|ANTHROPIC|OPENAI|DEEPSEEK|CLAUDE|VERTEX)_\\w*(KEY|TOKEN)\\w*\\b|aiplatform`))?.[0] ?? '';

describe('paid AI', () => {
  it('is reached only by the known files, each with a limit', () => {
    expect(code.filter((f) => PAID_AI.test(read(f))).sort()).toEqual(Object.keys(MAY_REACH).sort());
    expect(code.filter((f) => /require\(["']\.\/ai(Claude|Deepseek)["']\)/.test(read(f))).sort()).toEqual([...MAY_ASK].sort());
  });

  it('is never asked by a GitHub job or a command', () => {
    const workflows = files.filter((f) => /^\.github\/.*\.ya?ml$/.test(f));
    expect(workflows.length).toBeGreaterThan(2);
    for (const f of workflows) expect(paidIn(read(f)), f).toBe('');
    for (const f of files.filter((name) => /(^|\/)package\.json$/.test(name))) expect(paidIn(JSON.stringify(JSON.parse(read(f)).scripts ?? {})), f).toBe('');
  });

  it('is never asked by a job that runs on a timer', () => {
    const source = read('functions/index.js') + read('functions/scheduledJobs.js');
    const jobs = [...source.matchAll(/onSchedule(?:Real)?\([\s\S]*?\n\s*\)?\)?\);/g)].map(([job]) => job);
    expect(jobs.length).toBeGreaterThan(8);
    for (const job of jobs) expect(job).not.toMatch(/callAi|callDeepseek|callClaude|assistantHandler|assistantAsk|aiWriter|stockroomClaude|[pP]ractice"\)\.(run|start|practise)/);
  });

  it('notices the ways a job could start spending', () => {
    for (const bad of ['run: gcloud services enable aiplatform.googleapis.com', 'ANTHROPIC_API_KEY: x', 'run: curl https://openrouter.ai/api/v1/chat']) expect(paidIn(bad), bad).not.toBe('');
    expect(paidIn('run: pnpm test')).toBe('');
  });
});

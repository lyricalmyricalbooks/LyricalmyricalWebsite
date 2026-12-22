import { createRequire } from "module";
import { describe, expect, it } from "vitest";
import { CLAUDE_CAPS, CLAUDE_CHOICES, DEFAULT_CLAUDE_CAP, claudeKeyProblem, claudeMeter, usd } from "./aiWriter";

const claude = createRequire(import.meta.url)("../../../functions/aiClaude.js");

describe("The inventory app's Claude: rules match the server", () => {
  it("takes Claude keys and refuses others", () => {
    for (const k of ["sk-ant-api03-" + "a".repeat(80), ""]) expect(claudeKeyProblem(k)).toBe("");
    for (const k of ["sk-ant-short", "sk-or-v1-" + "a".repeat(64), "AIza" + "x".repeat(35), "not a key"]) expect(claudeKeyProblem(k)).toMatch(/sk-ant-/);
  });

  it("agrees on the two choices and the monthly limits", () => {
    expect(CLAUDE_CHOICES).toEqual(claude.CLAUDE_MODELS);
    expect(CLAUDE_CAPS).toEqual(claude.CLAUDE_CAPS);
    expect(DEFAULT_CLAUDE_CAP).toBe(claude.DEFAULT_CAP);
  });

  it("agrees on when Claude is paused", () => {
    const ms = Date.UTC(2026, 10, 26);
    const cases = [
      [null, 5],
      [{ months: { "2026-11": { costMicros: 4_999_999, requests: 9 } } }, 5],
      [{ months: { "2026-11": { costMicros: 5_000_000 } } }, 5],
      [{ months: { "2026-11": { costMicros: 9e9 } } }, 0],
      [{ months: { "2026-10": { costMicros: 9e9 } } }, 1],
      [{ paused: { reason: "credits" } }, 5],
      [{ paused: { reason: "limit" } }, 0],
    ] as const;
    for (const [usage, cap] of cases) expect(claudeMeter(usage, cap, ms).rest).toBe(claude.claudeRestReason(usage, cap, ms));
    expect(claudeMeter({ months: { "2026-11": { costMicros: 1200, requests: 3 } } }, 5, ms)).toEqual({ spentMicros: 1200, drafts: 3, rest: "" });
  });

  it("shows dollars plainly", () => {
    expect(usd(0)).toBe("$0.00");
    expect(usd(200)).toBe("under 1¢");
    expect(usd(1_234_567)).toBe("$1.23");
  });
});

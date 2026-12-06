import { describe, expect, it } from "vitest";
const { backupFoldersToPrune } = require("./sweepLimits");

describe("backupFoldersToPrune", () => {
  it("prunes both stale daily folders and stale pre-restore folders while keeping the newest", () => {
    const today = new Date("2026-12-20T12:00:00Z");
    const prefixes = [
      "backups/2026-12-20/",
      "backups/2026-12-10/",
      "backups/2026-12-01/",
      "backups/2026-12-01-pre-restore-150405/",
      "backups/manual-note/",
    ];
    expect(backupFoldersToPrune(prefixes, today, 14).sort()).toEqual([
      "backups/2026-12-01-pre-restore-150405/",
      "backups/2026-12-01/",
    ]);
  });
});

import { describe, expect, it } from "vitest";
import { BACKUP_FORMAT, chunkRestoreRows, formatBackupDayLabel, parseBackupFile } from "./backupRestore";

describe("parseBackupFile", () => {
  it("parses a valid backup file and summarises collections including subcollections", () => {
    const text = JSON.stringify({
      format: BACKUP_FORMAT,
      createdAt: "2026-12-05T07:17:00Z",
      complete: true,
      documents: [
        { path: "books/a", data: { title: "A" } },
        { path: "books/b", data: { title: "B" } },
        { path: "books/a/private/admin", data: { cost: 5 } },
        { path: "orders/o1", data: { total: 20 } },
      ],
    });
    const res = parseBackupFile(text);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.backup.complete).toBe(true);
    expect(res.backup.hasOrders).toBe(true);
    expect(res.backup.documents).toHaveLength(4);
    expect(res.backup.collections).toEqual([
      { name: "books", count: 2 },
      { name: "books/*/private", count: 1 },
      { name: "orders", count: 1 },
    ]);
  });

  it("rejects invalid JSON, wrong format, and malformed document paths", () => {
    expect(parseBackupFile("{not json").ok).toBe(false);
    expect(parseBackupFile(JSON.stringify({ format: "other", documents: [] })).ok).toBe(false);
    expect(parseBackupFile(JSON.stringify({ format: BACKUP_FORMAT, documents: [{ path: "books", data: {} }] })).ok).toBe(false);
    expect(parseBackupFile(JSON.stringify({ format: BACKUP_FORMAT, documents: [{ path: "books/a", data: "bad" }] })).ok).toBe(false);
  });
});

describe("chunkRestoreRows", () => {
  it("splits by both maxDocs and maxBytes while keeping oversized docs in their own chunk", () => {
    const rows = [
      { path: "books/1", data: { body: "a".repeat(200) } },
      { path: "books/2", data: { body: "b".repeat(200) } },
      { path: "books/3", data: { body: "c".repeat(200) } },
      { path: "books/4", data: { body: "d".repeat(600) } },
    ];
    const chunks = chunkRestoreRows(rows, { maxDocs: 2, maxBytes: 500 });
    expect(chunks.map((c) => c.map((r) => r.path))).toEqual([
      ["books/1", "books/2"],
      ["books/3"],
      ["books/4"],
    ]);
  });
});

describe("formatBackupDayLabel", () => {
  it("formats both normal daily backups and pre-restore safety backups", () => {
    expect(formatBackupDayLabel("2026-12-05")).toContain("2026");
    expect(formatBackupDayLabel("2026-12-05-pre-restore-150405", "2026-12-05T15:04:05Z")).toContain("(before restore)");
  });
});

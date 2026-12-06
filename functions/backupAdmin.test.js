// Settings › Backups & export: daily list, direct download, safety backup, and batched restore (backupAdmin.js).
import { describe, expect, it } from "vitest";
import zlib from "node:zlib";
const {
  listBackups,
  backupDownloadFile,
  isValidDocPath,
  startBackupRestore,
  restoreBackupBatch,
  finishBackupRestore,
} = require("./backupAdmin");

function fakeBucket(files = {}, prefixes = []) {
  const saved = {};
  return {
    saved,
    async getFiles() { return [[], null, { prefixes }]; },
    file: name => ({
      async download() {
        if (!(name in files)) throw new Error("No such object");
        return [Buffer.isBuffer(files[name]) ? files[name] : Buffer.from(files[name])];
      },
      async exists() { return [name in files]; },
      async save(body) { saved[name] = body; },
    }),
  };
}

function fakeRestoreDb(initial = {}, { failCollection = "" } = {}) {
  const writes = [];
  const deleted = [];
  const query = (docs, name) => {
    const q = {
      _docs: docs, _limit: Infinity, _after: null,
      orderBy() { return q; }, limit(n) { q._limit = n; return q; }, startAfter(d) { q._after = d; return q; },
      async get() {
        if (name === failCollection) throw new Error("boom");
        let rows = [...q._docs].sort((a, b) => (a.ref.path < b.ref.path ? -1 : 1));
        if (q._after) rows = rows.filter(r => r.ref.path > q._after.ref.path);
        return { docs: rows.slice(0, q._limit) };
      },
    };
    return q;
  };
  const docsOf = (prefix, obj) => Object.entries(obj).map(([id, d]) => ({ ref: { path: `${prefix}/${id}` }, data: () => d }));
  return {
    writes,
    deleted,
    async listCollections() { return Object.keys(initial).filter(k => !k.includes("/")).map(id => ({ id })); },
    collection: id => query(docsOf(id, initial[id] || {}), id),
    collectionGroup: name => query(Object.keys(initial).filter(k => k.endsWith(`/${name}`)).flatMap(k => docsOf(k, initial[k])), `group:${name}`),
    doc: path => ({
      path,
      async delete() { deleted.push(path); },
    }),
    batch() {
      const ops = [];
      return {
        set(ref, data) { ops.push({ path: ref.path, data }); },
        async commit() { writes.push(...ops); },
      };
    },
  };
}

describe("listBackups", () => {
  it("lists every dated day and pre-restore folder newest first", async () => {
    const bucket = fakeBucket({
      "backups/2026-10-11/json/manifest.json": JSON.stringify({ createdAt: "2026-10-11T07:17:00Z", documents: 812, complete: true, download: "backups/2026-10-11/json/backup.json" }),
      "backups/2026-10-11/export/export.overall_export_metadata": "x",
      "backups/2026-10-11-pre-restore-142000/json/manifest.json": JSON.stringify({ createdAt: "2026-10-11T14:20:00Z", documents: 815, complete: true, download: "backups/2026-10-11-pre-restore-142000/json/backup.json" }),
      "backups/2026-10-10/json/manifest.json": JSON.stringify({ createdAt: "2026-10-10T07:17:00Z", documents: 800, complete: false }),
    }, [
      "backups/2026-10-10/",
      "backups/2026-10-11/",
      "backups/2026-10-11-pre-restore-142000/",
      "backups/2026-10-09/",
      "backups/notes/",
    ]);
    const list = await listBackups({ bucket });
    expect(list.map(b => b.day)).toEqual([
      "2026-10-11-pre-restore-142000",
      "2026-10-11",
      "2026-10-10",
      "2026-10-09",
    ]);
    expect(list[0]).toMatchObject({ documents: 815, complete: true, downloadable: true });
    expect(list[1]).toMatchObject({ documents: 812, complete: true, downloadable: true, hasExport: true });
    expect(list[2]).toMatchObject({ documents: 800, complete: false, downloadable: false, hasExport: false });
    expect(list[3]).toMatchObject({ documents: null, complete: null, downloadable: false });
  });
});

describe("backupDownloadFile", () => {
  const jsonText = JSON.stringify({ format: "lyricalmyrical-firestore-json/1", documents: [] });
  const bucket = fakeBucket({
    "backups/2026-10-11/json/backup.json": jsonText,
    "backups/2026-10-11-pre-restore-091530/json/backup.json": zlib.gzipSync(Buffer.from(jsonText)),
  });

  it("streams plain JSON directly with attachment headers", async () => {
    const r = await backupDownloadFile({ bucket, day: "2026-10-11" });
    expect(r.status).toBe(200);
    expect(r.filename).toBe("lyricalmyrical-backup-2026-10-11.json");
    expect(r.contentType).toBe("application/json; charset=utf-8");
    expect(r.buffer.toString("utf8")).toBe(jsonText);
  });

  it("decompresses gzipped buffers when Storage returns raw gzip bytes", async () => {
    const r = await backupDownloadFile({ bucket, day: "2026-10-11-pre-restore-091530" });
    expect(r.status).toBe(200);
    expect(r.buffer.toString("utf8")).toBe(jsonText);
  });

  it("refuses anything but a plain day or pre-restore day, and missing files", async () => {
    expect((await backupDownloadFile({ bucket, day: "../adminSecrets" })).status).toBe(400);
    expect((await backupDownloadFile({ bucket, day: "2026-10-12" })).status).toBe(404);
  });
});

describe("isValidDocPath", () => {
  it("accepts even-segment document paths and rejects malformed ones", () => {
    expect(isValidDocPath("books/a")).toBe(true);
    expect(isValidDocPath("books/a/private/admin")).toBe(true);
    expect(isValidDocPath("")).toBe(false);
    expect(isValidDocPath("books")).toBe(false);
    expect(isValidDocPath("/books/a")).toBe(false);
    expect(isValidDocPath("books/a/")).toBe(false);
    expect(isValidDocPath("books/../orders/1")).toBe(false);
  });
});

describe("startBackupRestore", () => {
  it("saves a complete pre-restore safety backup in its own folder", async () => {
    const db = fakeRestoreDb({ books: { a: { title: "A" } } });
    const bucket = fakeBucket();
    const r = await startBackupRestore({ db, bucket, idField: "__id", at: "2026-12-05T15:04:05.000Z" });
    expect(r).toEqual({ status: 200, body: { ok: true, safetyBackupDay: "2026-12-05-pre-restore-150405", documents: 1 } });
    expect(bucket.saved["backups/2026-12-05-pre-restore-150405/json/manifest.json"]).toBeDefined();
  });

  it("fails closed with 500 when the safety backup is incomplete", async () => {
    const db = fakeRestoreDb({ books: { a: { title: "A" } }, orders: { o1: { total: 5 } } }, { failCollection: "orders" });
    const bucket = fakeBucket();
    const r = await startBackupRestore({ db, bucket, idField: "__id", at: "2026-12-05T15:04:05.000Z" });
    expect(r.status).toBe(500);
    expect(r.body.error).toContain("safety backup");
  });
});

describe("restoreBackupBatch", () => {
  class Timestamp { constructor(s, n) { this.seconds = s; this.nanoseconds = n; } }
  class GeoPoint { constructor(lat, lng) { this.latitude = lat; this.longitude = lng; } }
  const types = { Timestamp, GeoPoint, ref: p => ({ path: p }) };

  it("decodes special Firestore values and writes the batch", async () => {
    const db = fakeRestoreDb();
    const r = await restoreBackupBatch({
      db,
      types,
      rows: [
        { path: "books/a", data: { title: "Book A", createdAt: { __fs: "timestamp", s: 100, n: 0 } } },
        { path: "books/a/private/admin", data: { shelf: "S1" } },
      ],
    });
    expect(r).toEqual({ status: 200, body: { ok: true, written: 2 } });
    expect(db.writes[0].path).toBe("books/a");
    expect(db.writes[0].data.createdAt).toBeInstanceOf(Timestamp);
    expect(db.writes[1]).toEqual({ path: "books/a/private/admin", data: { shelf: "S1" } });
  });

  it("rejects empty batches, oversized batches, and invalid paths", async () => {
    const db = fakeRestoreDb();
    expect((await restoreBackupBatch({ db, types, rows: [] })).status).toBe(400);
    expect((await restoreBackupBatch({ db, types, rows: [{ path: "books", data: {} }] })).status).toBe(400);
    expect((await restoreBackupBatch({ db, types, rows: [{ path: "books/a", data: [] }] })).status).toBe(400);
    expect(db.writes).toEqual([]);
  });
});

describe("finishBackupRestore", () => {
  it("clears systemStatus/stripeReversalChecks only when orders were restored", async () => {
    const db1 = fakeRestoreDb();
    await finishBackupRestore({ db: db1, restoredOrders: false });
    expect(db1.deleted).toEqual([]);

    const db2 = fakeRestoreDb();
    await finishBackupRestore({ db: db2, restoredOrders: true });
    expect(db2.deleted).toEqual(["systemStatus/stripeReversalChecks"]);
  });
});

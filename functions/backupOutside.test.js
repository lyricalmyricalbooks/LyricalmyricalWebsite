import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { OUTSIDE_BACKUP, isResizedCopy, planFileMirror, refusedForPermission, runOutsideCopy } from "./backupOutside.js";
import { backupFoldersToPrune } from "./sweepLimits.js";

const DAY = 24 * 60 * 60 * 1000;

describe("backup pruning keeps a monthly backup for a year", () => {
  const today = new Date("2026-12-20T08:00:00Z");
  const days = [];
  for (let t = Date.parse("2025-10-01T00:00:00Z"); t <= today.getTime(); t += DAY) days.push(`backups/${new Date(t).toISOString().slice(0, 10)}/`);

  it("keeps the last 14 days and the first backup of each of the last 12 months", () => {
    const stale = new Set(backupFoldersToPrune(days, today, 14, { keepMonths: 12 }));
    const kept = days.filter(d => !stale.has(d));
    const recent = kept.filter(d => d >= "backups/2026-12-06/");
    const monthly = kept.filter(d => d < "backups/2026-12-06/");
    expect(recent).toHaveLength(15); // 6 Dec … 20 Dec: the cut-off day itself counts as recent
    expect(monthly).toEqual(["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]
      .map(m => `backups/${m}-01/`).concat("backups/2026-12-01/"));
    // Older than a year: gone, including 2025's monthly ones.
    expect(kept.some(d => d < "backups/2026-01-01/")).toBe(false);
  });

  it("a month whose first days are missing keeps its earliest backup instead", () => {
    const stale = backupFoldersToPrune(["backups/2026-11-07/", "backups/2026-11-09/", "backups/2026-12-19/"], today, 14, { keepMonths: 12 });
    expect(stale).toEqual(["backups/2026-11-09/"]);
  });

  it("works under another root and never touches the file mirror or hand-made folders", () => {
    const prefixes = ["website-backups/files/", "website-backups/2026-12-19/", "website-backups/2026-11-02/", "website-backups/2026-11-03/", "website-backups/old/"];
    expect(backupFoldersToPrune(prefixes, today, 14, { keepMonths: 12, root: "website-backups/" })).toEqual(["website-backups/2026-11-03/"]);
    // The default root ignores another root's folders.
    expect(backupFoldersToPrune(prefixes, today, 14)).toEqual([]);
  });

  it("the nightly job uses the monthly rule", () => {
    const src = readFileSync(new URL("./index.js", import.meta.url), "utf8");
    expect(src).toContain("BACKUP_KEEP_DAYS, { keepMonths: BACKUP_KEEP_MONTHS })");
    expect(src).toMatch(/const BACKUP_KEEP_MONTHS = 12;/);
  });
});

describe("file mirror plan", () => {
  const now = Date.parse("2026-12-20T08:00:00Z");
  it("copies new and changed files only", () => {
    const plan = planFileMirror({
      source: [{ name: "products/a.png", md5: "1" }, { name: "products/b.png", md5: "2" }, { name: "assets/c.jpg", md5: "3" }],
      mirror: [{ name: "products/a.png", md5: "1" }, { name: "products/b.png", md5: "old" }],
      now,
    });
    expect(plan).toEqual({ copy: ["products/b.png", "assets/c.jpg"], mark: [], unmark: [], drop: [] });
  });
  it("keeps a deleted file for 90 days, then lets it go, and un-marks one that came back", () => {
    const plan = planFileMirror({
      source: [{ name: "back.png", md5: "9" }],
      mirror: [
        { name: "back.png", md5: "9", missingSince: "2026-12-01T00:00:00Z" },
        { name: "gone-today.png", md5: "1" },
        { name: "gone-recently.png", md5: "1", missingSince: "2026-11-01T00:00:00Z" },
        { name: "gone-long-ago.png", md5: "1", missingSince: "2026-08-01T00:00:00Z" },
      ],
      now,
    });
    expect(plan).toEqual({ copy: [], mark: ["gone-today.png"], unmark: ["back.png"], drop: ["gone-long-ago.png"] });
  });
  it("skips the resized copies the photo sweep makes again", () => {
    expect(isResizedCopy("products/1791667400437-01-480w.webp")).toBe(true);
    expect(isResizedCopy("products/1791667400437-01.png")).toBe(false);
  });
});

// A tiny in-memory Storage: buckets of { name → { md5, meta } }.
function fakeStorage({ refuse = new Set() } = {}) {
  const buckets = new Map();
  const bucket = (bucketName) => {
    if (!buckets.has(bucketName)) buckets.set(bucketName, new Map());
    const files = buckets.get(bucketName);
    const guard = () => { if (refuse.has(bucketName)) { const e = new Error("caller does not have storage.objects.create access"); e.code = 403; throw e; } };
    const file = (name) => ({
      name,
      get metadata() { const f = files.get(name); return { md5Hash: f?.md5, metadata: f?.meta || {} }; },
      copy: async (dest) => { dest._bucket.guard(); dest._bucket.files.set(dest.name, { ...files.get(name), meta: {} }); },
      setMetadata: async ({ metadata }) => { guard(); const f = files.get(name); f.meta = { ...f.meta, ...metadata }; for (const k of Object.keys(f.meta)) if (f.meta[k] === null) delete f.meta[k]; },
      delete: async () => { guard(); files.delete(name); },
      _bucket: { guard, files },
    });
    return {
      file,
      getFiles: async ({ prefix, delimiter }) => {
        guard();
        const names = [...files.keys()].filter(n => n.startsWith(prefix));
        if (!delimiter) return [names.map(file)];
        const prefixes = [...new Set(names.map(n => n.slice(prefix.length)).filter(r => r.includes("/")).map(r => `${prefix}${r.split("/")[0]}/`))];
        return [[], null, { prefixes }];
      },
      deleteFiles: async ({ prefix }) => { guard(); for (const n of [...files.keys()]) if (n.startsWith(prefix)) files.delete(n); },
      put: (name, md5) => files.set(name, { md5, meta: {} }),
      names: () => [...files.keys()].sort(),
      files,
    };
  };
  const cache = new Map();
  return { bucket: (n) => { if (!cache.has(n)) cache.set(n, bucket(n)); return cache.get(n); } };
}

describe("runOutsideCopy", () => {
  const config = { bucket: "outside", root: "website-backups/" };
  const now = () => Date.parse("2026-12-20T08:20:00Z");
  const setup = (opts) => {
    const storage = fakeStorage(opts);
    const shop = storage.bucket("shop");
    shop.put("backups/2026-12-20/json/books.ndjson.gz", "a");
    shop.put("backups/2026-12-20/json/manifest.json", "b");
    shop.put("products/1-01.png", "p1");
    shop.put("products/1-01-480w.webp", "p1s");
    shop.put("digital-assets/book.epub", "e1");
    shop.put("backups/2026-12-19/json/books.ndjson.gz", "old");
    return { storage, shop };
  };

  it("is off when no bucket is set", async () => {
    const { storage, shop } = setup();
    expect(await runOutsideCopy({ storage, source: shop, day: "2026-12-20", deadline: Infinity, now, config: { bucket: "", root: "x/" } })).toEqual({ configured: false, ok: false });
  });

  it("sends the day's copy and mirrors the original files once", async () => {
    const { storage, shop } = setup();
    const first = await runOutsideCopy({ storage, source: shop, day: "2026-12-20", deadline: Infinity, now, config });
    expect(first).toMatchObject({ configured: true, ok: true, files: 2, photos: { total: 2, copied: 2, complete: true } });
    expect(storage.bucket("outside").names()).toEqual([
      "website-backups/2026-12-20/json/books.ndjson.gz", "website-backups/2026-12-20/json/manifest.json",
      "website-backups/files/digital-assets/book.epub", "website-backups/files/products/1-01.png",
    ]);
    const second = await runOutsideCopy({ storage, source: shop, day: "2026-12-20", deadline: Infinity, now, config });
    expect(second.photos).toMatchObject({ total: 2, copied: 0 });
  });

  it("stops at the deadline and reports what's left", async () => {
    const { storage, shop } = setup();
    const out = await runOutsideCopy({ storage, source: shop, day: "2026-12-20", deadline: 0, now, config });
    expect(out).toMatchObject({ ok: false, error: expect.stringContaining("Ran out of time") });
  });

  it("records a refusal as a permission problem without throwing", async () => {
    const { storage, shop } = setup({ refuse: new Set(["outside"]) });
    const out = await runOutsideCopy({ storage, source: shop, day: "2026-12-20", deadline: Infinity, now, config });
    expect(out).toMatchObject({ configured: true, ok: false, permission: true });
  });

  it("refusedForPermission spots 403s", () => {
    expect(refusedForPermission({ code: 403 })).toBe("permission");
    expect(refusedForPermission(new Error("timeout"))).toBe("");
  });

  it("points at the inventory app's project, owner's choice of 4 Dec 2026", () => {
    expect(OUTSIDE_BACKUP).toEqual({ bucket: "lyricalmyrical-37c46.firebasestorage.app", root: "website-backups/" });
  });

  it("the nightly backup runs it only after a good document copy and never fails the backup for it", () => {
    const src = readFileSync(new URL("./index.js", import.meta.url), "utf8");
    const job = src.slice(src.indexOf("async function runFirestoreBackup("), src.indexOf("exports.nightlyFirestoreBackup"));
    expect(job).toContain('if (trigger === "nightly" && copyResult.ok) {');
    expect(job.indexOf("runOutsideCopy(")).toBeLessThan(job.indexOf("const outcome = backupOutcome("));
    expect(job).toContain("extra.outside = outside;");
  });
});

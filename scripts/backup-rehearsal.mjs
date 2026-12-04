// Restore rehearsal (reliability round 4): proves a backup can actually be restored, without touching the live shop.
// Everything happens in the Firestore emulator (a throwaway database on this computer), never in a real project.
//
//   Self-test (CI-free, no download needed): makes a small sample shop, backs it up with the real backup code
//   (functions/backupJson.js), empties the database, restores with scripts/restore-json-backup.mjs and checks every
//   document came back exactly:
//     npx firebase-tools emulators:exec --only firestore --project demo-rehearsal "node scripts/backup-rehearsal.mjs"
//
//   Yearly rehearsal with a real backup: download a day's folder (Firebase console › Storage › backups/<day>/json,
//   or `gsutil -m cp -r gs://lyricalmyrical-web-v2.firebasestorage.app/backups/<day>/json ./restore`), then:
//     npx firebase-tools emulators:exec --only firestore --project demo-rehearsal "node scripts/backup-rehearsal.mjs --from ./restore"
//   It restores the folder into the emulator and checks each collection's count against the backup's manifest, and
//   that books, orders and settings are all there.
//
// `npm run backup:rehearse` runs the self-test. Steps for the yearly check: docs/agent-notes/functions.md › Backups.
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT = "demo-rehearsal";
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) {
  console.error("Run this inside the Firestore emulator: npx firebase-tools emulators:exec --only firestore --project demo-rehearsal \"node scripts/backup-rehearsal.mjs\"");
  process.exit(2);
}
const args = process.argv.slice(2);
const fromIdx = args.indexOf("--from");
const from = fromIdx > -1 ? path.resolve(args[fromIdx + 1] || "") : "";
const MUST_HAVE = ["books", "orders", "settings"];

const require = createRequire(new URL("../functions/package.json", import.meta.url));
const admin = require("./adminSdk.js")(require("firebase-admin"));
const { runJsonBackup, encodeValue } = require("./backupJson.js");
admin.initializeApp({ projectId: PROJECT });
const db = admin.firestore();
const restoreScript = fileURLToPath(new URL("./restore-json-backup.mjs", import.meta.url));

async function wipe() {
  const res = await fetch(`http://${host}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Couldn't empty the emulator: HTTP ${res.status}`);
}

/** Every document in the emulator, by path (sub-collections included), as comparable JSON. */
async function snapshotAll() {
  const out = new Map();
  const walk = async (refs) => {
    for (const ref of refs) {
      const snap = await ref.get();
      for (const d of snap.docs) {
        out.set(d.ref.path, JSON.stringify(encodeValue(d.data())));
        await walk(await d.ref.listCollections());
      }
    }
  };
  await walk(await db.listCollections());
  return out;
}

function restore(folder) {
  const run = spawnSync(process.execPath, [restoreScript, folder, "--apply", "--project", PROJECT], { stdio: "inherit", env: { ...process.env, GCLOUD_PROJECT: PROJECT } });
  if (run.status !== 0) throw new Error(`The restore script failed (exit ${run.status}).`);
}

/** Counts per manifest part after a restore; a part counts the documents of that collection (or group). */
async function countsFor(manifest) {
  const counts = {};
  for (const part of manifest.collections) {
    const q = part.id.startsWith("group:") ? db.collectionGroup(part.id.slice(6)) : db.collection(part.id);
    counts[part.id] = (await q.count().get()).data().count;
  }
  return counts;
}

function check(manifest, counts) {
  const problems = [];
  for (const part of manifest.collections) {
    const got = counts[part.id];
    const mark = got === part.documents ? "ok" : "MISMATCH";
    if (got !== part.documents) problems.push(`${part.id}: backup has ${part.documents}, restored ${got}`);
    console.log(`  ${mark.padEnd(8)} ${part.id.padEnd(28)} ${String(part.documents).padStart(6)} → ${got}`);
  }
  for (const id of MUST_HAVE) {
    const part = manifest.collections.find(c => c.id === id);
    if (!part || !part.documents) problems.push(`${id}: missing or empty in the backup`);
  }
  if (!manifest.complete) problems.push("the backup is marked incomplete");
  return problems;
}

/** A disk folder that behaves like the Storage bucket runJsonBackup writes to. */
function diskBucket(root) {
  return {
    file: (name) => ({
      save: async (body) => {
        const target = path.join(root, name);
        mkdirSync(path.dirname(target), { recursive: true });
        writeFileSync(target, body);
      },
    }),
  };
}

async function seedSampleShop() {
  const { Timestamp, GeoPoint } = admin.firestore;
  const batch = db.batch();
  batch.set(db.doc("settings/website"), { storeName: "Rehearsal Books", payments: { testMode: true }, nested: { list: [1, "two", { three: 3 }] } });
  batch.set(db.doc("settings/design"), { published: { sections: [{ id: "hero", on: true }] } });
  for (let i = 1; i <= 25; i += 1) {
    batch.set(db.doc(`books/book-${i}`), { title: `Book ${i}`, price: 20 + i, status: i % 5 ? "published" : "draft", createdAt: Timestamp.fromMillis(1764000000000 + i * 1000) });
    batch.set(db.doc(`books/book-${i}/private/admin`), { cost: i, supplierNote: `note ${i}` });
  }
  for (let i = 1; i <= 40; i += 1) {
    batch.set(db.doc(`orders/LM-${1000 + i}`), { orderId: `LM-${1000 + i}`, total: i * 10.5, paymentStatus: "paid", items: [{ id: `book-${(i % 25) + 1}`, quantity: 1 }], createdAt: new Date(1764000000000 + i * 60000).toISOString() });
  }
  batch.set(db.doc("analytics/2026-12-01"), { date: "2026-12-01", orders: 3, revenue: 61.5 });
  batch.set(db.doc("customerNotes/a"), { note: "Likes poetry", where: new GeoPoint(43.65, -79.38), raw: Buffer.from("hi") });
  await batch.commit();
}

let manifest;
let folder = from;
let before = null;
if (from) {
  manifest = JSON.parse(readFileSync(path.join(from, "manifest.json"), "utf8"));
  console.log(`Rehearsing a restore of the backup made ${manifest.createdAt} (${manifest.documents} documents) into the emulator…`);
  await wipe();
} else {
  console.log("Self-test: sample shop → backup → empty database → restore → compare");
  await wipe();
  await seedSampleShop();
  before = await snapshotAll();
  const root = mkdtempSync(path.join(tmpdir(), "rehearsal-"));
  manifest = await runJsonBackup({ db, bucket: diskBucket(root), folder: "backups/rehearsal/json", idField: admin.firestore.FieldPath.documentId() });
  folder = path.join(root, "backups/rehearsal/json");
  await wipe();
  if ((await snapshotAll()).size) throw new Error("The emulator wasn't empty before the restore.");
}

restore(folder);
const problems = check(manifest, await countsFor(manifest));
if (before) {
  const after = await snapshotAll();
  for (const [p, data] of before) if (after.get(p) !== data) problems.push(`${p} came back ${after.has(p) ? "different" : "missing"}`);
  for (const p of after.keys()) if (!before.has(p)) problems.push(`${p} appeared from nowhere`);
  console.log(`  compared ${before.size} documents field by field`);
}
if (problems.length) {
  console.error(`\nRestore rehearsal FAILED:\n  - ${problems.slice(0, 30).join("\n  - ")}`);
  process.exit(1);
}
console.log("\nRestore rehearsal passed: every document came back.");
process.exit(0);

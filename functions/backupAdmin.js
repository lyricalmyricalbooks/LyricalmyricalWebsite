// Settings › General › Backups & export: the list of daily backups kept in the bucket, direct download
// of one day's backup.json, and batched restore with an automatic pre-restore safety backup
// (admin only; createStripeCheckoutSession action "backups").
const zlib = require("zlib");
const { DOWNLOAD_FILE, decodeValue, runJsonBackup } = require("./backupJson");

const DAY_RE = /^(\d{4}-\d{2}-\d{2})(?:-pre-restore-(\d{6}))?$/;
const DAY_PREFIX_RE = /^backups\/(\d{4}-\d{2}-\d{2}(?:-pre-restore-\d{6})?)\/$/;
const MAX_RESTORE_BATCH = 400;

/** Every dated backups/<day>/ folder, newest first, with what its manifest says (null when it has none). */
async function listBackups({ bucket }) {
  const [, , api] = await bucket.getFiles({ prefix: "backups/", delimiter: "/", autoPaginate: false, maxResults: 1000 });
  const days = (api?.prefixes || [])
    .map(p => DAY_PREFIX_RE.exec(String(p))?.[1])
    .filter(Boolean)
    .sort()
    .reverse();
  return Promise.all(days.map(async day => {
    let manifest = null;
    try {
      const [buf] = await bucket.file(`backups/${day}/json/manifest.json`).download();
      manifest = JSON.parse(buf.toString("utf8"));
    } catch { /* no document copy that day (e.g. only a managed export, or the copy never finished) */ }
    const [hasExport] = await bucket.file(`backups/${day}/export/export.overall_export_metadata`).exists().catch(() => [false]);
    return {
      day,
      createdAt: manifest?.createdAt || "",
      documents: Number.isFinite(manifest?.documents) ? manifest.documents : null,
      complete: manifest ? manifest.complete === true : null,
      downloadable: !!manifest?.download,
      hasExport: !!hasExport,
    };
  }));
}

/** Downloads one day's backup.json from Storage without requiring IAM signBlob permissions. */
async function backupDownloadFile({ bucket, day }) {
  if (!DAY_RE.test(String(day || ""))) return { status: 400, body: { error: "Pick a backup day." } };
  const file = bucket.file(`backups/${day}/json/${DOWNLOAD_FILE}`);
  const [exists] = await file.exists();
  if (!exists) return { status: 404, body: { error: "That day's backup has no download file. Backups made from now on include one." } };
  const [raw] = await file.download();
  const buffer = raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b ? zlib.gunzipSync(raw) : raw;
  return {
    status: 200,
    filename: `lyricalmyrical-backup-${day}.json`,
    contentType: "application/json; charset=utf-8",
    buffer,
  };
}

/** True when `path` is a valid Firestore document path (even number of non-empty segments >= 2). */
function isValidDocPath(path) {
  if (typeof path !== "string" || !path || path.startsWith("/") || path.endsWith("/")) return false;
  const parts = path.split("/");
  if (parts.length < 2 || parts.length % 2 !== 0) return false;
  return parts.every(seg => seg.length > 0 && seg !== "." && seg !== "..");
}

/** Saves a fresh pre-restore safety backup before any documents are overwritten. Fails closed if incomplete. */
async function startBackupRestore({ db, bucket, idField, now = Date.now, at = new Date(now()).toISOString(), budgetMs = 45_000 }) {
  const safetyBackupDay = `${at.slice(0, 10)}-pre-restore-${at.slice(11, 19).replace(/:/g, "")}`;
  const manifest = await runJsonBackup({
    db,
    bucket,
    folder: `backups/${safetyBackupDay}/json`,
    idField,
    deadline: now() + budgetMs,
    now,
    at,
  });
  if (!manifest.complete) {
    return { status: 500, body: { error: "Could not finish the safety backup before restoring. Nothing was changed." } };
  }
  return { status: 200, body: { ok: true, safetyBackupDay, documents: manifest.documents } };
}

/** Overwrites one batch of documents from a backup file (newer documents not in the backup are left alone). */
async function restoreBackupBatch({ db, rows, types }) {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_RESTORE_BATCH) {
    return { status: 400, body: { error: `Expected 1 to ${MAX_RESTORE_BATCH} documents per batch.` } };
  }
  for (const row of rows) {
    if (!isValidDocPath(row?.path) || !row?.data || typeof row.data !== "object" || Array.isArray(row.data)) {
      return { status: 400, body: { error: "This backup file contains an invalid document path or data." } };
    }
  }
  const batch = db.batch();
  for (const row of rows) {
    batch.set(db.doc(row.path), decodeValue(row.data, types));
  }
  await batch.commit();
  return { status: 200, body: { ok: true, written: rows.length } };
}

/** Clears the Stripe reversal schedule after restoring orders so the next sweep re-checks them. */
async function finishBackupRestore({ db, restoredOrders }) {
  if (restoredOrders === true) {
    await db.doc("systemStatus/stripeReversalChecks").delete();
  }
  return { status: 200, body: { ok: true } };
}

module.exports = {
  MAX_RESTORE_BATCH,
  listBackups,
  backupDownloadFile,
  isValidDocPath,
  startBackupRestore,
  restoreBackupBatch,
  finishBackupRestore,
};

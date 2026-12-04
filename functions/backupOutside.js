// The outside copy of the nightly backup (reliability round 4, December 2026).
//
// The nightly backup (runFirestoreBackup in index.js) lives in the shop's own Storage bucket. A problem with the
// shop's Google project itself (deleted, locked, a wrong bulk delete) would take the backups with it, so each night
// the finished document copy is also copied to a bucket in ANOTHER Google project, together with a mirror of the
// shop's files (book photos, site pictures and the digital books customers buy).
//
// Where: OUTSIDE_BACKUP below — the one value to change to move it (bucket "" switches it off). Owner's choice,
// 4 Dec 2026: a separate folder in the inventory app's project (lyricalmyrical-37c46). The Functions' service
// account needs "Storage Object Admin" on that bucket (it overwrites changed files and clears old copies); until it
// has it, every copy fails with 403, which systemStatus/backup records and Settings › Backups & export shows. The
// inventory app's Storage rules must keep website-backups/ unreadable to its users (orders and paid books live there).
//
// Layout in that bucket:
//   <root><YYYY-MM-DD>/json/…   the day's document copy (same files as backups/<day>/json/ in the shop's bucket);
//                               kept like the shop's own: 14 days plus the first backup of each month for a year.
//   <root>files/<path>          a mirror of every original file under FILE_PREFIXES. Only new or changed files are
//                               copied (by MD5), so a night copies a handful. A file deleted from the shop stays in
//                               the mirror for KEEP_MISSING_DAYS (marked missingSince) before it goes too.
"use strict";

const { backupFoldersToPrune, goodBackupDays } = require("./sweepLimits");

/** The outside copy's place. Set bucket to "" to switch the outside copy off. */
const OUTSIDE_BACKUP = { bucket: "lyricalmyrical-37c46.firebasestorage.app", root: "website-backups/" };
/** The shop's own files that are copied (backups/ is never one of them). */
const FILE_PREFIXES = ["products/", "assets/", "digital-assets/"];
const KEEP_MISSING_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;

/** Resized copies (`…-480w.webp`) are made again from the original by storageImageSweep, so they aren't mirrored. */
const isResizedCopy = name => /-\d+w\.webp$/i.test(String(name));

const md5Of = f => String(f?.metadata?.md5Hash || "");
const missingSinceOf = f => String(f?.metadata?.metadata?.missingSince || "");

/**
 * What one night does to the mirror (pure). `source` and `mirror` are [{ name, md5, missingSince? }], mirror names
 * without the mirror prefix. Returns { copy, mark, unmark, drop } (names): copy new or changed files; mark files
 * that left the shop; unmark files that came back unchanged; drop files gone for longer than keepMissingDays.
 */
function planFileMirror({ source, mirror, now = Date.now(), keepMissingDays = KEEP_MISSING_DAYS }) {
  const inSource = new Map(source.map(f => [f.name, f.md5]));
  const inMirror = new Map(mirror.map(f => [f.name, f]));
  const copy = [];
  const unmark = [];
  for (const [name, md5] of inSource) {
    const m = inMirror.get(name);
    if (!m || !md5 || m.md5 !== md5) copy.push(name);
    else if (m.missingSince) unmark.push(name);
  }
  const mark = [];
  const drop = [];
  for (const m of mirror) {
    if (inSource.has(m.name)) continue;
    const since = Date.parse(m.missingSince || "");
    if (!Number.isFinite(since)) mark.push(m.name);
    else if (now - since > keepMissingDays * DAY) drop.push(m.name);
  }
  return { copy, mark, unmark, drop };
}

/** "permission" when Google refused this service account (403), else "". */
function refusedForPermission(err) {
  const code = Number(err?.code || err?.response?.status || 0);
  return code === 403 || /permission|forbidden|does not have storage\./i.test(String(err?.message || "")) ? "permission" : "";
}

async function listAll(bucket, prefix) {
  const [files] = await bucket.getFiles({ prefix, autoPaginate: true });
  return files;
}

/** Copies every file of the day's document copy to the outside bucket. Returns { files, complete }. */
async function copyDayFolder({ source, dest, from, to, deadline, now }) {
  // The manifest goes last, so a copy cut short has none and is never taken for a whole backup.
  const files = (await listAll(source, from)).sort((a, b) => (a.name.endsWith("/manifest.json") ? 1 : 0) - (b.name.endsWith("/manifest.json") ? 1 : 0));
  let copied = 0;
  for (const file of files) {
    if (now() >= deadline) return { files: copied, total: files.length, complete: false };
    await file.copy(dest.file(`${to}${file.name.slice(from.length)}`));
    copied += 1;
  }
  return { files: copied, total: files.length, complete: true };
}

/** Brings `<root>files/` up to date with the shop's files, within the deadline (the rest waits for tomorrow). */
async function mirrorFiles({ source, dest, mirrorPrefix, deadline, now }) {
  const sourceFiles = [];
  for (const prefix of FILE_PREFIXES) {
    for (const f of await listAll(source, prefix)) if (!f.name.endsWith("/") && !isResizedCopy(f.name)) sourceFiles.push(f);
  }
  const mirrorFiles = (await listAll(dest, mirrorPrefix)).filter(f => !f.name.endsWith("/"));
  const plan = planFileMirror({
    source: sourceFiles.map(f => ({ name: f.name, md5: md5Of(f) })),
    mirror: mirrorFiles.map(f => ({ name: f.name.slice(mirrorPrefix.length), md5: md5Of(f), missingSince: missingSinceOf(f) })),
    now: now(),
  });
  const byName = new Map(sourceFiles.map(f => [f.name, f]));
  const result = { total: sourceFiles.length, copied: 0, waiting: 0, marked: 0, dropped: 0, complete: true };
  const at = new Date(now()).toISOString();
  for (const name of plan.copy) {
    if (now() >= deadline) { result.complete = false; result.waiting = plan.copy.length - result.copied; break; }
    await byName.get(name).copy(dest.file(`${mirrorPrefix}${name}`));
    result.copied += 1;
  }
  for (const name of plan.unmark) {
    if (now() >= deadline) { result.complete = false; break; }
    await dest.file(`${mirrorPrefix}${name}`).setMetadata({ metadata: { missingSince: null } });
  }
  for (const name of plan.mark) {
    if (now() >= deadline) { result.complete = false; break; }
    await dest.file(`${mirrorPrefix}${name}`).setMetadata({ metadata: { missingSince: at } });
    result.marked += 1;
  }
  for (const name of plan.drop) {
    if (now() >= deadline) { result.complete = false; break; }
    await dest.file(`${mirrorPrefix}${name}`).delete({ ignoreNotFound: true });
    result.dropped += 1;
  }
  return result;
}

/**
 * The whole outside copy for one night. `storage` = admin.storage(); `source` = the shop's bucket.
 * Never throws: the result is recorded in systemStatus/backup as `outside`.
 * { configured, ok, bucket, folder, files, photos: { total, copied, waiting, … }, error, permission }
 */
async function runOutsideCopy({ storage, source, day, deadline, now = Date.now, config = OUTSIDE_BACKUP, keepDays = 14, keepMonths = 12 }) {
  if (!config?.bucket) return { configured: false, ok: false };
  const dest = storage.bucket(config.bucket);
  const folder = `${config.root}${day}/json/`;
  const out = { configured: true, ok: false, bucket: config.bucket, folder, files: 0, error: "", permission: false };
  try {
    const sent = await copyDayFolder({ source, dest, from: `backups/${day}/json/`, to: folder, deadline, now });
    out.files = sent.files;
    if (!sent.total) throw new Error(`No document copy for ${day} to send.`);
    if (!sent.complete) throw new Error(`Ran out of time after ${sent.files} of ${sent.total} files.`);
    out.ok = true;
  } catch (err) {
    out.permission = refusedForPermission(err) === "permission";
    out.error = String(err?.message || err).slice(0, 300);
    return out;
  }
  try {
    out.photos = await mirrorFiles({ source, dest, mirrorPrefix: `${config.root}files/`, deadline, now });
  } catch (err) {
    out.photos = { error: String(err?.message || err).slice(0, 300) };
  }
  try {
    const [, , api] = await dest.getFiles({ prefix: config.root, delimiter: "/", autoPaginate: false });
    const isGood = await goodBackupDays(dest, config.root);
    const stale = backupFoldersToPrune(api?.prefixes || [], new Date(now()), keepDays, { keepMonths, root: config.root, isGood });
    for (const prefix of stale) await dest.deleteFiles({ prefix, force: true });
    out.pruned = stale.length;
  } catch (err) {
    out.pruneError = String(err?.message || err).slice(0, 300);
  }
  return out;
}

module.exports = { OUTSIDE_BACKUP, FILE_PREFIXES, KEEP_MISSING_DAYS, isResizedCopy, planFileMirror, refusedForPermission, runOutsideCopy };

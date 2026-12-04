// Small, pure helpers that keep scheduled jobs and triggers inside their time limits (PR 10).

/**
 * Runs `worker` over `items` a few at a time (`size` in parallel) and stops starting new batches once
 * `deadline` (ms since epoch) has passed, so a function is never killed halfway through a send. Items not
 * started are returned in `skipped` for the next run. A worker that throws is counted in `failed`.
 */
async function runInBatches(items, size, worker, { deadline = Infinity, now = Date.now } = {}) {
  const skipped = [];
  let processed = 0;
  let failed = 0;
  const step = Math.max(1, Math.floor(size) || 1);
  for (let i = 0; i < items.length; i += step) {
    if (now() >= deadline) { skipped.push(...items.slice(i)); break; }
    const results = await Promise.allSettled(items.slice(i, i + step).map(item => worker(item)));
    for (const r of results) { if (r.status === "fulfilled") processed += 1; else failed += 1; }
  }
  return { processed, failed, skipped };
}

/**
 * Backup folders (`<root>YYYY-MM-DD/`, root "backups/" by default) to delete: every dated folder older than
 * `keepDays`, except the newest folder, any folder that is not a plain date (so a hand-made folder is left alone),
 * and — with `keepMonths` — the first backup of each of the last `keepMonths` calendar months (this month counts as
 * one), so a mistake noticed weeks later still has a month-old copy to go back to.
 */
function backupFoldersToPrune(prefixes, today = new Date(), keepDays = 30, { keepMonths = 0, root = "backups/" } = {}) {
  const escaped = root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}(\\d{4}-\\d{2}-\\d{2})\\/?$`);
  const dated = [];
  for (const prefix of Array.isArray(prefixes) ? prefixes : []) {
    const m = pattern.exec(String(prefix));
    if (m && Number.isFinite(Date.parse(`${m[1]}T00:00:00Z`))) dated.push({ prefix: `${root}${m[1]}/`, day: m[1] });
  }
  if (!dated.length) return [];
  dated.sort((a, b) => (a.day < b.day ? 1 : -1));
  const cutoff = new Date(today.getTime() - keepDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const monthsKept = new Set();
  if (keepMonths > 0) {
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth();
    const oldest = new Date(Date.UTC(y, m - (keepMonths - 1), 1)).toISOString().slice(0, 7);
    // Oldest first, so each month keeps its first backup.
    for (const d of [...dated].reverse()) {
      const month = d.day.slice(0, 7);
      if (month < oldest || monthsKept.has(month)) continue;
      monthsKept.add(month);
      d.monthly = true;
    }
  }
  return dated.slice(1).filter(d => d.day < cutoff && !d.monthly).map(d => d.prefix);
}

module.exports = { runInBatches, backupFoldersToPrune };

// What Google charges for each of the owner's projects, for the stockroom app's Settings › Cloud costs (5 December 2026,
// cloud cost plan). Google's billing export writes every charge into a BigQuery table in this project; once a morning
// this reads the last six months from it, sums them per project and per kind of charge in plain words, and writes one
// small summary into the stockroom's database (inventoryLinkStore.writeCloudCosts), which the app only reads. No key
// leaves this server; the query uses the Functions' own Google sign-in (the metadata server's token).
//
// Amounts are whole cents in the billing account's currency (CAD). `billed` is what Google charges after its credits
// (the free allowance); `credits` is how much those covered.

const PROJECT = "lyricalmyrical-web-v2";
const DATASET = "billing_export";
const BILLING_ACCOUNT = "01D059-7BFEDC-8C0FC0";
const TABLE = `${PROJECT}.${DATASET}.gcp_billing_export_v1_${BILLING_ACCOUNT.replace(/-/g, "_")}`;
const LOCATION = "US";
const MONTHS_KEPT = 6;
const ITEMS_SHOWN = 5;

/** The owner's projects, in the words the tab shows. Any other project shows under its own name. */
const PROJECT_NAMES = {
  "lmb-platform-prod": "Colophon platform",
  "lmb-test-shop": "Test shop",
  "lyricalmyrical-web-v2": "Your website",
  "ecommerce-shops-514319": "Colophon shops",
  "lyricalmyrical-37c46": "This stockroom app",
};
const PROJECT_NOTES = {
  "ecommerce-shops-514319": "Where paying shops will live",
};

const OTHER = "Everything else";

/** A charge's plain label, from Google's service and SKU names. */
function chargeLabel(service = "", sku = "") {
  const s = String(service);
  const k = String(sku);
  if (/scheduler/i.test(s)) return "Timers that wake jobs up";
  if (/firestore|datastore/i.test(s) || /firestore/i.test(k)) return /read/i.test(k) ? "Reading the database" : "Saving and storing data";
  if (/functions|cloud run/i.test(s)) return "Running code";
  if (/secret manager/i.test(s)) return "Saved secret settings";
  if (/cloud storage/i.test(s)) return "Stored files and backups";
  if (/hosting/i.test(s)) return "Sending pages to visitors";
  if (/artifact registry|cloud build/i.test(s)) return "Building updates";
  if (/bigquery/i.test(s)) return "Cost reports";
  return OTHER;
}

// Retain billing precision until each displayed total is complete.
const micros = (amount) => {
  const n = Math.round(Number(amount ?? 0) * 1e6);
  if (!Number.isSafeInteger(n)) throw new Error("Invalid billing amount");
  return n;
};
const cents = (n) => Math.sign(n) * Math.round(Math.abs(n) / 10000) || 0;
/** "202611" → "2026-11". */
const monthKey = (invoiceMonth) => `${String(invoiceMonth).slice(0, 4)}-${String(invoiceMonth).slice(4, 6)}`;

/** The first invoice month (YYYYMM) the query reads: MONTHS_KEPT months back, this one included. */
function fromMonth(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS_KEPT - 1), 1));
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function buildQuery(now = new Date()) {
  const from = fromMonth(now);
  if (!/^\d{6}$/.test(from)) throw new Error("bad month");
  return [
    "SELECT invoice.month AS month, project.id AS project_id, ANY_VALUE(project.name) AS project_name,",
    "  service.description AS service, sku.description AS sku, SUM(CAST(cost AS NUMERIC)) AS cost,",
    "  SUM(IFNULL((SELECT SUM(CAST(c.amount AS NUMERIC)) FROM UNNEST(credits) c), 0)) AS credits,",
    "  ANY_VALUE(currency) AS currency, FORMAT_TIMESTAMP('%FT%TZ', MAX(export_time)) AS exported",
    `FROM \`${TABLE}\``,
    `WHERE invoice.month >= '${from}' AND cost_type != 'tax'`,
    "GROUP BY month, project_id, service, sku",
  ].join("\n");
}

/** A month's share of the way through, 0–1, in UTC (close enough for a forecast). */
function monthProgress(key, now) {
  const [y, m] = key.split("-").map(Number);
  const start = Date.UTC(y, m - 1, 1);
  const end = Date.UTC(y, m, 1);
  return Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)));
}

/**
 * The summary the stockroom shows, from the query's rows ({ month, project_id, project_name, service, sku, cost,
 * credits, currency, exported }). Months newest first; projects and their charges biggest first.
 */
function summarize(rows, { now = new Date() } = {}) {
  const months = new Map();
  let currency = "CAD";
  let exportedAt = "";
  for (const row of rows) {
    if (!row || !row.month) continue;
    if (row.currency) currency = String(row.currency);
    if (row.exported && String(row.exported) > exportedAt) exportedAt = String(row.exported);
    const key = monthKey(row.month);
    if (!months.has(key)) months.set(key, new Map());
    const projects = months.get(key);
    const id = String(row.project_id || "");
    if (!projects.has(id)) projects.set(id, { id, name: PROJECT_NAMES[id] || String(row.project_name || id || "Not tied to a project"), cost: 0, credits: 0, items: new Map() });
    const p = projects.get(id);
    const cost = micros(row.cost);
    const credits = micros(row.credits);
    p.cost += cost;
    p.credits += credits;
    const label = chargeLabel(row.service, row.sku);
    p.items.set(label, (p.items.get(label) || 0) + cost + credits);
  }
  const thisMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const out = [...months.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .slice(0, MONTHS_KEPT)
    .map(([key, projects]) => {
      const values = [...projects.values()];
      const billed = cents(values.reduce((sum, p) => sum + p.cost + p.credits, 0));
      const credits = cents(values.reduce((sum, p) => sum - p.credits, 0));
      const list = values.map((p) => {
        const items = [...p.items.entries()].map(([label, amount]) => ({ label, amount })).filter((i) => i.amount !== 0)
          .sort((a, b) => b.amount - a.amount);
        const shown = items.filter((i) => i.label !== OTHER).slice(0, ITEMS_SHOWN);
        const rest = items.filter((i) => !shown.includes(i)).reduce((sum, i) => sum + i.amount, 0);
        if (rest !== 0) shown.push({ label: OTHER, amount: rest });
        return { id: p.id, name: p.name, note: PROJECT_NOTES[p.id] || "", billed: cents(p.cost + p.credits), credits: cents(-p.credits),
          subCent: p.cost + p.credits > 0 && !cents(p.cost + p.credits),
          items: shown.map(({ label, amount }) => ({ label, amount: cents(amount) })).filter((i) => i.amount !== 0) };
      });
      // The owner's own projects always show, at zero when Google charged nothing.
      for (const [id, name] of Object.entries(PROJECT_NAMES)) {
        if (!list.some((p) => p.id === id)) list.push({ id, name, note: PROJECT_NOTES[id] || "", billed: 0, credits: 0, items: [] });
      }
      list.sort((a, b) => b.billed - a.billed || a.name.localeCompare(b.name));
      const current = key === thisMonth;
      const progress = current ? monthProgress(key, now) : 1;
      // Too early in the month to say: a forecast from two days is mostly noise.
      const forecast = current && progress >= 0.1 ? Math.round(billed / progress) : null;
      return { month: key, current, billed, credits, forecast, projects: list };
    });
  return { version: 1, currency, exportedAt, months: out };
}

/** Turns a BigQuery REST answer ({ schema, rows: [{ f: [{ v }] }] }) into plain objects. */
function rowsOf(answer) {
  const fields = (answer && answer.schema && answer.schema.fields || []).map((f) => f.name);
  return (answer && answer.rows || []).map((r) => Object.fromEntries(fields.map((name, i) => [name, r.f[i] ? r.f[i].v : null])));
}

/** The Functions' own access token, from the metadata server. */
async function metadataToken(fetchImpl = fetch) {
  const res = await fetchImpl("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token", {
    headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`no access token (${res.status})`);
  return (await res.json()).access_token;
}

class ExportNotReady extends Error {}

async function runQuery({ fetchImpl = fetch, token, now = new Date() }) {
  const res = await fetchImpl(`https://bigquery.googleapis.com/bigquery/v2/projects/${PROJECT}/queries`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ query: buildQuery(now), useLegacySql: false, location: LOCATION, maximumBytesBilled: "1000000000", timeoutMs: 60000 }),
    signal: AbortSignal.timeout(90000),
  });
  const body = await res.json().catch(() => ({}));
  const message = body && body.error && body.error.message || "";
  if (res.status === 404 || /Not found: (Table|Dataset)/i.test(message)) throw new ExportNotReady(message || "no export yet");
  if (!res.ok) throw new Error(message || `BigQuery answered ${res.status}`);
  if (!body.jobComplete) throw new Error("the cost report took too long");
  if (body.pageToken || Number(body.totalRows) > (body.rows || []).length) throw new Error("Incomplete billing report");
  return rowsOf(body);
}

/**
 * The morning job: reads the export and writes the summary. `write(summary, { merge })` stores it in the stockroom.
 * Before the export has its first rows it writes `status: "waiting"`; on a failure `status: "error"` with plain words,
 * and in both cases keeps the last good months (merge).
 */
async function syncCloudCosts({ write, fetchImpl = fetch, getToken = () => metadataToken(fetchImpl), now = new Date(), log = console }) {
  const checkedAt = now.toISOString();
  try {
    const rows = await runQuery({ fetchImpl, token: await getToken(), now });
    if (!rows.length) {
      await write({ status: "waiting", checkedAt }, { merge: true });
      return { status: "waiting" };
    }
    const summary = summarize(rows, { now });
    await write({ ...summary, status: "ok", checkedAt, updatedAt: checkedAt, error: null }, { merge: false });
    return { status: "ok", months: summary.months.length };
  } catch (err) {
    if (err instanceof ExportNotReady) {
      await write({ status: "waiting", checkedAt }, { merge: true });
      return { status: "waiting" };
    }
    log.error("cloudCostsSync:", err && err.message);
    await write({ status: "error", checkedAt, error: "This morning's update didn't come through." }, { merge: true });
    throw err;
  }
}

module.exports = { TABLE, PROJECT_NAMES, chargeLabel, fromMonth, buildQuery, summarize, rowsOf, syncCloudCosts };

// Admin report actions of createStripeCheckoutSession: backups list, AI writing assistant, Google Analytics,
// Search Console, BigQuery journeys and the traffic-count reset. Every one is admin-only and never touches orders,
// payments or stock. index.js passes in its own db, admin SDK and guards, so the handler tests' fakes still apply.
const { handleAiWrite } = require("./aiWriter");
const { aiOff } = require("./assistantHandler");
const { deepseekUsageStore } = require("./aiDeepseek");
const { claudeUsageStore } = require("./aiClaude");
const { handleStockroomClaude } = require("./stockroomClaude");
const { handleGa4Report, metadataCredentials } = require("./googleAnalytics");
const { handleSearchConsole, SCOPE: SEARCH_CONSOLE_SCOPE } = require("./searchConsole");
const { handleBigQueryJourneys, SCOPE: BIGQUERY_SCOPE } = require("./bigQueryJourneys");
const { handleTrafficReset } = require("./trafficReset");

function adminReportActions({ db, admin, requireAdmin, readAdminSecret, hitLimit, LIMITS }) {
  /** Settings › General › Backups & export › list, download, and restore operations. */
  async function handleBackups(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const {
        listBackups,
        backupDownloadFile,
        startBackupRestore,
        restoreBackupBatch,
        finishBackupRestore,
      } = require("./backupAdmin");
      const projectId = process.env.GCLOUD_PROJECT || admin.app().options.projectId;
      const bucket = admin.storage().bucket(admin.app().options.storageBucket || `${projectId}.firebasestorage.app`);
      const op = req.body?.op;
      if (op === "download") {
        const result = await backupDownloadFile({ bucket, day: req.body.day });
        if (result.status !== 200) return res.status(result.status).json(result.body);
        res.set("Content-Type", result.contentType);
        res.set("Content-Disposition", `attachment; filename="${result.filename}"`);
        res.set("Cache-Control", "no-store");
        return res.status(200).send(result.buffer);
      }
      if (op === "restoreStart") {
        const { status, body } = await startBackupRestore({
          db,
          bucket,
          idField: admin.firestore.FieldPath.documentId(),
        });
        return res.status(status).json(body);
      }
      if (op === "restoreBatch") {
        const types = {
          Timestamp: admin.firestore.Timestamp,
          GeoPoint: admin.firestore.GeoPoint,
          ref: p => db.doc(p),
        };
        const { status, body } = await restoreBackupBatch({ db, rows: req.body.rows, types });
        return res.status(status).json(body);
      }
      if (op === "restoreFinish") {
        const { status, body } = await finishBackupRestore({ db, restoredOrders: req.body.restoredOrders === true });
        return res.status(status).json(body);
      }
      res.status(200).json({ backups: await listBackups({ bucket }) });
    } catch (err) {
      console.error("backups admin failed:", err);
      res.status(500).json({ error: "Couldn't complete the backup request. Try again in a minute." });
    }
  }

  // The Write with AI buttons (Books › edit, Studio), on DeepSeek with the Assistant's monthly limit and meter.
  async function handleAiWriteRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const secrets = db.collection("adminSecrets");
      const { FieldValue } = admin.firestore;
      const allow = () => hitLimit(db, "ai-write", req, LIMITS.aiWrite);
      // Settings › General › Claude for the inventory app › Check key / Try again.
      if (req.body?.op === "checkClaude") {
        if (!(await allow())) return res.status(429).json({ error: "That's a lot of AI requests in a short time. Wait a few minutes and try again." });
        const checked = await handleStockroomClaude({ op: "check" }, { readSettings: () => readAdminSecret("ai"), isOff: async () => (await readAdminSecret("assistant")).inventoryOff === true, usage: claudeUsageStore(secrets.doc("claudeUsage"), FieldValue) });
        return res.status(checked.status).json(checked.body);
      }
      const { status, body } = await handleAiWrite(req.body || {}, {
        readSettings: async () => {
          const [ai, assistant] = await Promise.all([readAdminSecret("ai"), readAdminSecret("assistant")]);
          return { voice: ai.voice, capDollars: assistant.capDollars, off: aiOff(assistant) };
        },
        allow,
        usage: deepseekUsageStore(secrets.doc("deepseekUsage"), FieldValue),
        bucket: admin.app().options.storageBucket || `${process.env.GCLOUD_PROJECT || admin.app().options.projectId}.firebasestorage.app`,
      });
      res.status(status).json(body);
    } catch (err) {
      console.error("aiWrite failed:", err?.message || err);
      res.status(500).json({ error: "The AI assistant couldn't answer just now. Try again in a minute." });
    }
  }

  // Overview › Google Analytics figures (admin): the GA4 Data API read with this function's own service account.
  async function handleGa4ReportRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleGa4Report(req.body || {}, {
        readSettings: () => readAdminSecret("googleAnalytics"),
        allow: () => hitLimit(db, "ga4-report", req, LIMITS.ga4),
        credentials: () => metadataCredentials(fetch),
        fetchImpl: fetch,
        projectId: process.env.GCLOUD_PROJECT || admin.app().options.projectId || "",
      });
      res.status(status).json(body);
    } catch (err) {
      console.error("ga4Report failed:", err?.message || err);
      res.status(500).json({ error: "Google Analytics couldn't be read just now. Try again in a minute." });
    }
  }

  // Overview › Found on Google (admin): the Search Console API read with this function's own service account.
  async function handleSearchConsoleRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleSearchConsole(req.body || {}, {
        readSettings: () => readAdminSecret("googleAnalytics"),
        allow: () => hitLimit(db, "search-console", req, LIMITS.ga4),
        credentials: () => metadataCredentials(fetch, SEARCH_CONSOLE_SCOPE),
        fetchImpl: fetch,
        projectId: process.env.GCLOUD_PROJECT || admin.app().options.projectId || "",
      });
      res.status(status).json(body);
    } catch (err) {
      console.error("searchConsole failed:", err?.message || err);
      res.status(500).json({ error: "Search Console couldn't be read just now. Try again in a minute." });
    }
  }

  // Overview › Visitor journeys / Last page before leaving (admin): one read-only query over the GA4 BigQuery export,
  // run with this function's own service account (functions/bigQueryJourneys.js).
  async function handleBigQueryJourneysRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleBigQueryJourneys(req.body || {}, {
        readSettings: () => readAdminSecret("googleAnalytics"),
        allow: () => hitLimit(db, "bigquery-journeys", req, LIMITS.ga4),
        credentials: () => metadataCredentials(fetch, BIGQUERY_SCOPE),
        fetchImpl: fetch,
        projectId: process.env.GCLOUD_PROJECT || admin.app().options.projectId || "",
      });
      res.status(status).json(body);
    } catch (err) {
      console.error("bigQueryJourneys failed:", err?.message || err);
      res.status(500).json({ error: "BigQuery couldn't be read just now. Try again in a minute." });
    }
  }

  // Overview › Start traffic counts again (admin): deletes the shop's own daily traffic counters, never orders.
  async function handleResetTrafficRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleTrafficReset(req.body || {}, { db, by: adminUser.email });
      res.status(status).json(body);
    } catch (err) {
      console.error("resetTraffic failed:", err?.message || err);
      res.status(500).json({ error: "The traffic counts couldn't be reset. Try again in a minute." });
    }
  }

  return {
    backups: handleBackups,
    aiWrite: handleAiWriteRequest,
    ga4Report: handleGa4ReportRequest,
    searchConsole: handleSearchConsoleRequest,
    bigQueryJourneys: handleBigQueryJourneysRequest,
    resetTraffic: handleResetTrafficRequest,
  };
}

module.exports = { adminReportActions };

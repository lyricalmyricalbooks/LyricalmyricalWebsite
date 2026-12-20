import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { TABLE, chargeLabel, fromMonth, buildQuery, summarize, rowsOf, syncCloudCosts } = require("./cloudCosts.js");

const row = (month, project_id, service, sku, cost, credits = 0) =>
  ({ month, project_id, project_name: project_id, service, sku, cost, credits, currency: "CAD", exported: "2026-12-05T10:00:00Z" });

describe("cloud costs", () => {
  it("names charges in plain words", () => {
    expect(chargeLabel("Cloud Scheduler", "Jobs")).toBe("Timers that wake jobs up");
    expect(chargeLabel("Cloud Firestore", "Cloud Firestore Read Ops")).toBe("Reading the database");
    expect(chargeLabel("Cloud Firestore", "Cloud Firestore Entity Writes")).toBe("Saving and storing data");
    expect(chargeLabel("Cloud Run Functions", "CPU Allocation Time")).toBe("Running code");
    expect(chargeLabel("Secret Manager", "Secret version replica storage")).toBe("Saved secret settings");
    expect(chargeLabel("Cloud Storage", "Standard Storage")).toBe("Stored files and backups");
    expect(chargeLabel("Something New", "x")).toBe("Everything else");
  });

  it("reads six months, this one included, from the billing account's table", () => {
    expect(fromMonth(new Date("2026-12-05T12:00:00Z"))).toBe("202607");
    expect(fromMonth(new Date("2026-03-01T00:00:00Z"))).toBe("202510");
    const q = buildQuery(new Date("2026-12-05T12:00:00Z"));
    expect(q).toContain(TABLE);
    expect(TABLE).toBe("lyricalmyrical-web-v2.billing_export.gcp_billing_export_v1_01D059_7BFEDC_8C0FC0");
    expect(q).toContain("invoice.month >= '202607'");
  });

  it("sums per month and project after credits, biggest first, with every own project shown", () => {
    const now = new Date("2026-12-16T00:00:00Z");
    const s = summarize([
      row("202611", "lmb-platform-prod", "Cloud Scheduler", "Jobs", 2.46),
      row("202611", "lmb-platform-prod", "Cloud Firestore", "Cloud Firestore Read Ops", 2.5, -0.76),
      row("202611", "lmb-test-shop", "Cloud Run Functions", "CPU", 1.88),
      row("202611", "lmb-test-shop", "Cloud Build", "Build minutes", 1.2, -1.2),
      row("202612", "lyricalmyrical-web-v2", "Cloud Scheduler", "Jobs", 0.5),
    ], { now });
    expect(s.months.map((m) => m.month)).toEqual(["2026-12", "2026-11"]);
    const nov = s.months[1];
    expect(nov.billed).toBe(246 + 174 + 188);
    expect(nov.credits).toBe(76 + 120);
    expect(nov.current).toBe(false);
    expect(nov.forecast).toBe(null);
    expect(nov.projects.map((p) => p.name)).toEqual(["Colophon platform", "Test shop", "Colophon shops", "This stockroom app", "Your website"]);
    expect(nov.projects[0].items).toEqual([{ label: "Timers that wake jobs up", amount: 246 }, { label: "Reading the database", amount: 174 }]);
    expect(nov.projects[1].items).toEqual([{ label: "Running code", amount: 188 }], "a charge the free allowance covered in full isn't listed");
    const dec = s.months[0];
    expect(dec.current).toBe(true);
    expect(dec.forecast).toBeGreaterThan(dec.billed);
  });

  it("gives no forecast in the first days of a month", () => {
    const s = summarize([row("202612", "lmb-test-shop", "Cloud Scheduler", "Jobs", 0.1)], { now: new Date("2026-12-02T00:00:00Z") });
    expect(s.months[0].forecast).toBe(null);
  });

  it("turns BigQuery's answer into rows", () => {
    expect(rowsOf({ schema: { fields: [{ name: "month" }, { name: "cost" }] }, rows: [{ f: [{ v: "202611" }, { v: "1.5" }] }] }))
      .toEqual([{ month: "202611", cost: "1.5" }]);
    expect(rowsOf({})).toEqual([]);
  });

  const answer = (status, body) => async () => ({ ok: status < 400, status, json: async () => body });

  it("writes the summary on a good morning", async () => {
    const writes = [];
    const body = { jobComplete: true, schema: { fields: ["month", "project_id", "service", "sku", "cost", "credits", "currency"].map((name) => ({ name })) },
      rows: [{ f: ["202611", "lmb-test-shop", "Cloud Scheduler", "Jobs", "0.11", "0", "CAD"].map((v) => ({ v })) }] };
    const out = await syncCloudCosts({ write: async (doc, opts) => void writes.push([doc, opts]), fetchImpl: answer(200, body), getToken: async () => "t", now: new Date("2026-12-05T11:10:00Z") });
    expect(out.status).toBe("ok");
    expect(writes[0][1]).toEqual({ merge: false });
    expect(writes[0][0].status).toBe("ok");
    expect(writes[0][0].months[0].projects.find((p) => p.id === "lmb-test-shop").billed).toBe(11);
  });

  it("says it is waiting while the export has no table or rows yet, keeping what was there", async () => {
    const writes = [];
    const write = async (doc, opts) => void writes.push([doc, opts]);
    await syncCloudCosts({ write, fetchImpl: answer(404, { error: { message: "Not found: Table x" } }), getToken: async () => "t" });
    await syncCloudCosts({ write, fetchImpl: answer(200, { jobComplete: true, schema: { fields: [] }, rows: [] }), getToken: async () => "t" });
    expect(writes.map(([doc, opts]) => [doc.status, opts.merge])).toEqual([["waiting", true], ["waiting", true]]);
  });

  it("marks a failed morning in plain words and keeps the last good months", async () => {
    const writes = [];
    await expect(syncCloudCosts({ write: async (doc, opts) => void writes.push([doc, opts]), fetchImpl: answer(403, { error: { message: "Access Denied" } }), getToken: async () => "t", log: { error() {} } }))
      .rejects.toThrow("Access Denied");
    expect(writes[0][0]).toMatchObject({ status: "error", error: "This morning's update didn't come through." });
    expect(writes[0][1]).toEqual({ merge: true });
  });
});

it("nets fractional charges and refunds before rounding the account total", () => {
  const { months: [m] } = summarize([
    row("202612", "a", "A", "", 0.014, -0.009),
    row("202612", "b", "B", "", 0.004),
    row("202612", "c", "C", "", -0.012),
  ]);
  expect(m.billed).toBe(0);
  expect(m.projects.find(p => p.id === "b").subCent).toBe(true);
  expect(m.projects.find(p => p.id === "c").billed).toBe(-1);
  expect(buildQuery()).toContain("cost_type != 'tax'");
});

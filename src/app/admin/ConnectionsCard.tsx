import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { auth } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import { adminApi } from "./api";
import { slugForSubTab, subTabPage } from "./adminRoute";
import { FIX_ROUTES, ago, checkBadge, healthSummary, type HealthCheck, type HealthRecord } from "./connections";
import { friendlyError } from "./settingsLayout";
import { DataTable, SecondaryButton, SectionCard, StatusBadge } from "./riso/components";

// Settings › General › Upkeep › Connections: every service the shop relies on, from the hourly health watch
// (functions/healthWatch.js). Check now (action "healthCheck") re-checks the sign-ins at once; nothing is emailed.
async function checkNow(): Promise<HealthRecord> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "healthCheck" }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "The check didn't finish. Try again in a minute.");
  return result.health || null;
}

/** The admin address of a Fix route (`#settings/payments/methods`); the hash listener opens it. */
function fixHash(fix: string): string {
  const r = FIX_ROUTES[fix];
  if (!r) return "";
  const slug = slugForSubTab(subTabPage(r), r.subTab);
  return `#${[r.tab, r.settingsTab, slug].filter(Boolean).join("/")}`;
}

export function ConnectionsCard() {
  const [record, setRecord] = useState<HealthRecord | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.getHealthStatus().then((r) => setRecord(r), () => setFailed(true));
  }, []);

  const recheck = async () => {
    setBusy(true);
    try {
      const health = await checkNow();
      setRecord(health);
      const problems = (health?.checks || []).filter((c) => c.state === "problem").length;
      if (problems) toast.error(`${problems} still need${problems === 1 ? "s" : ""} you.`);
      else toast.success("Everything is working.");
    } catch (err: any) {
      toast.error(friendlyError(err, "finish the check"));
    } finally { setBusy(false); }
  };

  const summary = record === undefined ? null : healthSummary(record);
  const rows = record?.checks || [];
  return (
    <SectionCard title="Connections" description="Every service the shop relies on, checked hourly."
      actions={<SecondaryButton size="sm" disabled={busy} onClick={recheck}>{busy ? "Checking…" : "Check now"}</SecondaryButton>}>
      <p style={{ margin: "0 0 12px" }}>
        {failed ? <><StatusBadge tone="warning">Couldn't read the check</StatusBadge> <span className="rp-hint">Reload this page.</span></>
          : summary ? <><StatusBadge tone={summary.tone}>{summary.label}</StatusBadge>{record?.checkedAt ? <span className="rp-hint"> Checked {ago(record.checkedAt)}. A problem lasting an hour is emailed to you.</span> : <span className="rp-hint"> The first check runs within the hour.</span>}</>
          : <span className="rp-hint">Reading the last check…</span>}
      </p>
      {rows.length > 0 && (
        <DataTable<HealthCheck>
          caption="Connections"
          stackOnPhone
          rows={rows}
          rowKey={(c) => c.id}
          rowState={(c) => (c.state === "problem" ? "failed" : undefined)}
          columns={[
            { key: "service", header: "Service", lead: true, render: (c) => <span style={{ whiteSpace: "nowrap" }}>{c.label}</span> },
            { key: "status", header: "Status", render: (c) => { const b = checkBadge(c); return <><StatusBadge tone={b.tone}>{b.label}</StatusBadge>{c.state === "problem" && c.detail ? <span className="rp-hint"> {c.detail}</span> : null}</>; } },
            { key: "ok", header: "Last worked", render: (c) => <span className="rp-hint" style={{ whiteSpace: "nowrap" }}>{c.state === "off" ? "—" : ago(c.lastOkAt)}</span> },
            { key: "fix", header: "", render: (c) => c.state === "problem" && FIX_ROUTES[c.fix || ""]
              ? <SecondaryButton size="sm" onClick={() => { window.location.hash = fixHash(c.fix!); }}>{FIX_ROUTES[c.fix!].label}</SecondaryButton>
              : null },
          ]}
        />
      )}
    </SectionCard>
  );
}

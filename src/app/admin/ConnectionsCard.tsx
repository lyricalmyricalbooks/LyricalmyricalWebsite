import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { auth } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import { adminApi } from "./api";
import { FIX_ROUTES, ago, checkBadge, healthSummary, routeHash, type HealthRecord } from "./connections";
import { friendlyError } from "./settingsLayout";
import { SecondaryButton, SectionCard, StatusBadge } from "./riso/components";
import { DatabaseBackup, Mail, Wallet, Zap } from "lucide-react";
import { markFor, type Mark } from "./riso/bento";
import { StateTile } from "./riso/drawn";

/** Icons for the services whose names don't say what they do. */
const SERVICE_MARKS: Record<string, Mark> = { paypal: { icon: Wallet, tint: "sky" }, email: { icon: Mail, tint: "lilac" }, backup: { icon: DatabaseBackup, tint: "apricot" } };

// Settings › General › Upkeep › Connections: every service the shop relies on, from the hourly health watch
// (functions/healthWatch.js). Check now (action "healthCheck") re-checks the sign-ins at once. Problems show as an
// alert above every admin page and on the Overview's Needs you; nothing is emailed.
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
  return r ? routeHash(r) : "";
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
          : summary ? <><StatusBadge tone={summary.tone}>{summary.label}</StatusBadge>{record?.checkedAt ? <span className="rp-hint"> Checked {ago(record.checkedAt)}. Problems show as alerts across the admin.</span> : <span className="rp-hint"> The first check runs within the hour.</span>}</>
          : <span className="rp-hint">Reading the last check…</span>}
      </p>
      {rows.length > 0 && (
        <ul className="dr-tiles" aria-label="Connections">
          {rows.map((c) => {
            const b = checkBadge(c);
            const bad = c.state === "problem";
            return (
              <li key={c.id}>
                <StateTile mark={SERVICE_MARKS[c.id] || markFor(c.label) || { icon: Zap, tint: "lilac" }} name={c.label} tint={bad ? "alert" : undefined}
                  words={bad ? <>{b.label}. {c.detail || ""} Last worked {ago(c.lastOkAt)}.</> : c.state === "off" ? b.label : <>{b.label} · {ago(c.lastOkAt)}</>}>
                  {bad && FIX_ROUTES[c.fix || ""]
                    ? <SecondaryButton size="sm" onClick={() => { window.location.hash = fixHash(c.fix!); }}>{FIX_ROUTES[c.fix!].label}</SecondaryButton>
                    : <span className="dr-light" data-on={c.state === "ok" || undefined} aria-hidden="true" />}
                </StateTile>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
